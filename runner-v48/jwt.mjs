// jwt.mjs — local verification of Supabase user access tokens (runner-fast,
// 2026-12-02). Plain ESM over WebCrypto, shared by the Deno entry and the
// Node/Deno test harness.
//
// Why: every runner call used to spend one sequential round trip on
// GET /auth/v1/user just to learn the caller's id. An access token is a
// signed JWT; verifying the signature here gives the same identity with no
// network trip.
//
// What counts as verified (all must hold):
//   - the signature checks out against a key we trust:
//       HS256 -> the project's JWT secret (env, when the deploy provides it)
//       ES256 / RS256 / EdDSA -> a key from the project's own JWKS
//         (${SUPABASE_URL}/auth/v1/.well-known/jwks.json), matched by kid
//     `alg: none` and any other alg are never accepted;
//   - exp is in the future (no skew allowance), nbf (if present) is not
//     in the future beyond 30 s;
//   - role === "authenticated" and sub is a non-empty string — the anon
//     key and service-role JWTs are NOT users;
//   - aud (if present) contains "authenticated"; iss (if present) is this
//     project's auth issuer (a mismatch here defers to the auth server).
//
// Results:
//   { ok: true, sub, exp }           verified locally
//   { ok: false, final: true }       definitively not a user token (expired,
//                                    wrong role, malformed) — reject
//   { ok: false, final: false }      cannot decide locally (no key for this
//                                    alg/kid, signature mismatch that could
//                                    be a rotated secret, JWKS unreachable) —
//                                    the caller falls back to /auth/v1/user,
//                                    i.e. the auth server decides.
//
// A signature MISMATCH is deliberately not final: if the configured secret
// were stale (rotated), treating it as final would lock every player out.
// The fallback asks the auth server, which rejects a forged token.
//
// Difference from /auth/v1/user worth knowing: a locally verified token is
// accepted until its exp even if its session was revoked (sign-out) in the
// meantime. PostgREST behaves the same way (it verifies the JWT, it does
// not look up the session), so this grants nothing the token cannot
// already do against the REST API directly; the old 60 s identity cache had
// the same property for 60 s.

const enc = new TextEncoder();

function b64urlToBytes(s) {
  s = s.replace(/-/g, "+").replace(/_/g, "/");
  while (s.length % 4) s += "=";
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
function b64urlJson(s) {
  return JSON.parse(new TextDecoder().decode(b64urlToBytes(s)));
}

// Cheap structural pre-check (no crypto): three segments, JSON header and
// payload, exp not already past. Lets the entry refuse garbage before any
// database work starts in parallel with verification.
export function decodeUnverified(token) {
  if (typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 3 || !parts[0] || !parts[1]) return null;
  try {
    const header = b64urlJson(parts[0]);
    const payload = b64urlJson(parts[1]);
    if (!header || typeof header !== "object" || !payload || typeof payload !== "object") return null;
    return { header, payload, parts };
  } catch { return null; }
}

const ALGS = {
  HS256: { kind: "hmac" },
  ES256: { kind: "jwk", import: { name: "ECDSA", namedCurve: "P-256" }, verify: { name: "ECDSA", hash: "SHA-256" } },
  RS256: { kind: "jwk", import: { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, verify: { name: "RSASSA-PKCS1-v1_5" } },
  EdDSA: { kind: "jwk", import: { name: "Ed25519" }, verify: { name: "Ed25519" } },
};

/** @param {{ supabaseUrl?: string, secret?: string, fetchFn?: (u: string, i: object) => Promise<Response>, jwksTtlMs?: number, jwksNegTtlMs?: number, now?: () => number }} [opts] */
export function createJwtVerifier({ supabaseUrl, secret = "", fetchFn = (u, i) => fetch(u, i), jwksTtlMs = 10 * 60 * 1000, jwksNegTtlMs = 60 * 1000, now = () => Date.now() } = {}) {
  const issuer = supabaseUrl ? supabaseUrl.replace(/\/+$/, "") + "/auth/v1" : null;
  const jwksUrl = issuer ? issuer + "/.well-known/jwks.json" : null;
  let hmacKeyP = null;
  // { at, keys: Map<kid, {jwk, keyP}> , empty: bool }
  let jwks = null;
  let jwksInflight = null;
  let lastForcedRefresh = 0;

  function hmacKey() {
    if (!secret) return null;
    if (!hmacKeyP) {
      hmacKeyP = crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
      hmacKeyP.catch(() => { hmacKeyP = null; });
    }
    return hmacKeyP;
  }

  async function loadJwks(force) {
    const t = now();
    if (!force && jwks && t - jwks.at < (jwks.empty ? jwksNegTtlMs : jwksTtlMs)) return jwks;
    if (jwksInflight) return jwksInflight;
    if (!jwksUrl) return null;
    jwksInflight = (async () => {
      try {
        const r = await fetchFn(jwksUrl, {});
        if (!r.ok) throw new Error("jwks " + r.status);
        const j = await r.json();
        const keys = new Map();
        for (const k of (j && Array.isArray(j.keys) ? j.keys : [])) {
          if (!k || typeof k !== "object") continue;
          keys.set(k.kid || "", { jwk: k, keyP: null });
        }
        jwks = { at: now(), okAt: now(), keys, empty: keys.size === 0 };
      } catch {
        // Refresh failed. Keep the last good keys only while they are at most
        // one extra TTL past their own expiry; after that trust nothing
        // locally, so /auth/v1/user decides (a removed key must not stay
        // trusted indefinitely just because JWKS is unreachable).
        const prev = jwks && jwks.okAt != null && now() - jwks.okAt < 2 * jwksTtlMs ? jwks : null;
        jwks = { at: now(), okAt: prev ? prev.okAt : null, keys: prev ? prev.keys : new Map(), empty: true };
      } finally { jwksInflight = null; }
      return jwks;
    })();
    return jwksInflight;
  }

  async function jwkKey(alg, kid) {
    let set = await loadJwks(false);
    let ent = set && set.keys.get(kid || "");
    if (!ent && now() - lastForcedRefresh > 30000) {
      // Unknown kid: keys may have rotated — refresh at most every 30 s.
      lastForcedRefresh = now();
      set = await loadJwks(true);
      ent = set && set.keys.get(kid || "");
    }
    if (!ent) return null;
    const spec = ALGS[alg];
    if (ent.jwk.alg && ent.jwk.alg !== alg) return null;
    if (!ent.keyP) {
      const { kid: _k, alg: _a, key_ops: _o, use: _u, ext: _e, ...pub } = ent.jwk;
      // Public members only — never a private component, even if served.
      for (const priv of ["d", "p", "q", "dp", "dq", "qi", "k"]) delete pub[priv];
      ent.keyP = crypto.subtle.importKey("jwk", pub, spec.import, false, ["verify"]);
      ent.keyP.catch(() => { ent.keyP = null; });
    }
    try { return await ent.keyP; } catch { return null; }
  }

  async function verify(token) {
    const d = decodeUnverified(token);
    if (!d) return { ok: false, final: true, reason: "malformed" };
    const { header, payload, parts } = d;
    const t = Math.floor(now() / 1000);
    // Claims first: these are final regardless of the signature.
    if (typeof payload.exp !== "number" || payload.exp <= t) return { ok: false, final: true, reason: "expired" };
    if (typeof payload.nbf === "number" && payload.nbf > t + 30) return { ok: false, final: true, reason: "nbf" };
    if (payload.role !== "authenticated") return { ok: false, final: true, reason: "role" };
    if (typeof payload.sub !== "string" || !payload.sub) return { ok: false, final: true, reason: "sub" };
    // aud / iss mismatches are NOT final: a custom domain or a differently
    // spelled SUPABASE_URL must not lock players out — the auth server
    // decides those (fallback), exactly as before.
    if (payload.aud !== undefined) {
      const aud = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
      if (!aud.includes("authenticated")) return { ok: false, final: false, reason: "aud" };
    }
    if (payload.iss !== undefined && issuer && payload.iss !== issuer) return { ok: false, final: false, reason: "iss" };

    const alg = header.alg;
    const spec = Object.prototype.hasOwnProperty.call(ALGS, alg) ? ALGS[alg] : null;
    if (!spec) return { ok: false, final: false, reason: "alg" }; // incl. "none": never accepted locally
    const data = enc.encode(parts[0] + "." + parts[1]);
    let sig;
    try { sig = b64urlToBytes(parts[2]); } catch { return { ok: false, final: true, reason: "malformed" }; }
    let good = false;
    try {
      if (spec.kind === "hmac") {
        const kp = hmacKey();
        if (!kp) return { ok: false, final: false, reason: "no-secret" };
        good = await crypto.subtle.verify("HMAC", await kp, sig, data);
      } else {
        const key = await jwkKey(alg, header.kid);
        if (!key) return { ok: false, final: false, reason: "no-key" };
        good = await crypto.subtle.verify(spec.verify, key, sig, data);
      }
    } catch { return { ok: false, final: false, reason: "crypto" }; }
    if (!good) return { ok: false, final: false, reason: "signature" };
    return { ok: true, sub: payload.sub, exp: payload.exp };
  }

  return { verify, _loadJwks: loadJwks };
}

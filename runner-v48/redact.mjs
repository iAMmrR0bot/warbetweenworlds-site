// redact.mjs — ESM port of backend/redact.js (the fog-of-war redaction
// layer, BACKEND.md §2), with the two runner-phase fixes from DEPLOY.md §9:
//
//   D6: player entries KEEP their `team` field (the main-tree port dropped
//       it; the SQL view_leaks reads team membership from the authoritative
//       state, but clients need it to render team surfaces).
//   D9: TEAM-VISION MERGE — under settings.teamplay, a viewer's territory
//       grant is the UNION of every same-team player's viewFor grant
//       (mirrors client.js viewForTeam and SQL fog_grants in migration
//       0007: a cell takes its least-fogged form across the team — units
//       known if any member knows them; owner known if any member knows
//       it). The log filter's observability set uses the same union.
//
//   D10: FIELD-LEVEL redaction of cross-boundary log entries. The entry-
//       level filter dealt any battle/capture/moveIn/fortify touching the
//       viewer's ring BYTE-IDENTICAL (one-endpoint audit, 2026-12-01: the
//       hidden side's dice, losses, capture owner and garrison counts all
//       leaked). Bystanders now get the hidden side neutralized/dropped
//       per event type; parties (actor, or the battle-time defender from
//       an ownership replay over the initial deal) keep full detail.
//
//   D11: PER-EVENT visibility (src #43). D10 judged every log entry by
//       the viewer's CURRENT grant, so sight gained later dealt a
//       region's whole past verbatim. The timeline replay now derives
//       the viewer's grant AT each event's index (own + ring from the
//       replayed ownership, team-unioned under teamplay) and every
//       territory test uses it — in both directions. The replay also
//       honours BOOT events (the engine wrapper now logs them): a
//       booted player's land moves to the neutral id at the boot
//       index, ending their defender-party status there; the dealt
//       boot event itself is verbatim for the booted player (and team)
//       and a count-free shell for everyone else. A legacy guard voids
//       the defender-party grant for currently-booted players whose
//       logs carry no boot event (pre-fix games) — see redactForPlayer.
//
// Fog-hides-eliminations (v2.0.8) is kept verbatim from backend/redact.js.
//
// The engine is INJECTED (first argument) so this module stays portable
// between Node and Deno: createRedact(engine) -> { redactForPlayer,
// redactForSpectator, validateView, teamTerrGrant }.

export function createRedact(engine) {

  // #166 caches. createRedact is hoisted to module scope in index.ts, so
  // these live for the whole isolate (worker), not one request:
  //  - adjCache: map object -> adjacency (the transport hands every pump
  //    the same cached map object, so the memo hits across requests).
  //  - logCache: initialOwners object -> per-viewer incremental timeline
  //    + filtered-log entries (the runner's per-game owners cache hands
  //    the same owners object to every settle of a game). Entries
  //    validate the projected log prefix by length + boundary/sample
  //    fingerprints and fall back to a full recompute on any mismatch;
  //    the log is append-only, so a validated prefix is advanced, never
  //    replayed.
  const adjCache = new WeakMap();
  const logCache = new WeakMap();
  function adjacencyFor(map) {
    if (!map || typeof map !== "object") return buildAdjacency(map);
    let adj = adjCache.get(map);
    if (!adj) { adj = buildAdjacency(map); adjCache.set(map, adj); }
    return adj;
  }
  function logFp(e) {
    try { return JSON.stringify(e); } catch { return null; }
  }

  // TRUCES: diplomacy events, dealt to the two parties (player / partner) only.
  const TRUCE_LOG_TYPES = { truceOffer: 1, truceAccept: 1, truceDecline: 1, truceEndAgree: 1, truceEnd: 1, oathbreak: 1 };
  function truceParty(e, pid) { return pid != null && (e.player === pid || e.partner === pid); }

  function playerIn(state, pid) {
    for (let i = 0; i < state.players.length; i++) {
      if (state.players[i].id === pid) return state.players[i];
    }
    return null;
  }

  function teamOf(state, pid) {
    const p = playerIn(state, pid);
    return p && p.team != null ? p.team : null;
  }

  function teamplayOn(state) {
    return !!(state.settings && state.settings.teamplay);
  }

  // The viewer's effective territory grant: viewFor for a solo viewer;
  // the union over all same-team players under teamplay.
  function teamTerrGrant(state, playerId) {
    const base = engine.viewFor(state, playerId);
    if (!teamplayOn(state)) return base.terr;
    const team = teamOf(state, playerId);
    if (team == null) return base.terr;
    const merged = {};
    for (const id in base.terr) merged[id] = { owner: base.terr[id].owner, units: base.terr[id].units };
    for (const p of state.players) {
      if (p.id === playerId || p.team == null || p.team !== team) continue;
      const mt = engine.viewFor(state, p.id).terr;
      for (const id in merged) {
        const c = mt[id];
        if (!c) continue;
        if (merged[id].units === -1 && c.units !== -1) { merged[id].units = c.units; merged[id].owner = c.owner; }
        else if (merged[id].owner === "unknown" && c.owner !== "unknown") merged[id].owner = c.owner;
      }
    }
    return merged;
  }

  function visibleSet(terr) {
    const vis = {};
    for (const id in terr) if (terr[id].units !== -1) vis[id] = true;
    return vis;
  }

  function anyVisible(vis, ids) {
    for (let i = 0; i < ids.length; i++) if (ids[i] && vis[ids[i]]) return true;
    return false;
  }

  // Map adjacency (mirrors engine.adjacency: symmetric closure over
  // territories[].borders). Built from state.map; a missing/malformed
  // map yields an empty adjacency, which narrows every per-event grant
  // to the viewer-side owned set alone — fail closed, never wider.
  function buildAdjacency(map) {
    const adj = {};
    if (!map || !Array.isArray(map.territories)) return adj;
    for (let i = 0; i < map.territories.length; i++) {
      const t = map.territories[i];
      adj[t.id] = adj[t.id] || {};
      const borders = t.borders || [];
      for (let j = 0; j < borders.length; j++) adj[t.id][borders[j]] = true;
    }
    for (let i = 0; i < map.territories.length; i++) {
      const t = map.territories[i];
      const borders = t.borders || [];
      for (let j = 0; j < borders.length; j++) {
        if (adj[borders[j]]) adj[borders[j]][t.id] = true;
      }
    }
    return adj;
  }

  // Per-event timeline replay (D10 + D11): one pass producing, per index,
  //   defs[i]  — the owner of a battle/capture's `to` immediately BEFORE
  //              the event (the battle-time defender / capture victim).
  //              Ownership changes only at capture events — and at BOOT
  //              events (D11): a boot converts the player's territories
  //              to grey neutrals, so the replay moves them to the
  //              neutral id and the booted player stops resolving as
  //              the defender of their old land. ABANDON events (0041)
  //              convert identically and ride the same branch below.
  //   visAt[i] — whether the event's from/to/terr sat inside the
  //              VIEWER's full-information grant (units !== -1: own +
  //              ring at light/medium, own only at heavy/total) as of
  //              JUST BEFORE the event. The grant is maintained
  //              incrementally: sideOwned (territories owned by a
  //              viewer-side player — the viewer, or any teammate under
  //              teamplay, matching the D9 union) plus ringCount (per
  //              territory, its number of side-owned neighbours). A
  //              capture costs O(degree); a boot O(territories). The
  //              replay is exact given the owners at log start (the
  //              initial deal, re-derived from the game's seed by the
  //              caller — see redactForPlayer's third argument). Without
  //              the deal, fallbackBaseOwners leaves every territory
  //              that was ever captured OUT of the base map, so its
  //              pre-first-capture defenders resolve to null and those
  //              entries fail closed (field-stripped for everyone but
  //              the attacker) instead of leaking on a guess; a
  //              territory missing from the base map likewise joins
  //              sideOwned only when a capture assigns it — the
  //              per-event grant fails closed exactly where the
  //              defender test does.
  //   boots    — players with a boot event in the log (the legacy
  //              guard in redactForPlayer contrasts it with the
  //              CURRENT state's booted flags).
  function createTimelineCursor(baseOwners, adj, fog, sideHas) {
    const NEUTRAL = engine.NEUTRAL_ID || "neutral";
    const owner = Object.assign({}, baseOwners);
    const defs = [];
    const visAt = [];
    const boots = {};
    const withRing = fog !== "heavy" && fog !== "total";
    const sideOwned = {};
    const ringCount = {};

    function ringDelta(id, d) {
      const nbs = adj[id] || {};
      for (const nb in nbs) ringCount[nb] = (ringCount[nb] || 0) + d;
    }
    for (const id in owner) {
      if (owner[id] != null && sideHas(owner[id])) sideOwned[id] = true;
    }
    if (withRing) for (const id in sideOwned) ringDelta(id, +1);

    function inGrant(id) {
      if (!id) return false;
      if (sideOwned[id]) return true;
      return withRing && (ringCount[id] || 0) > 0;
    }

    const NOREF = { from: false, to: false, terr: false };
    let next = 0;
    // Advance the replay over events[next..to). The replay is
    // prefix-stable under appends: defs/visAt/boots for existing indices
    // never change when events append (the only retroactive input to
    // the filter, deadDefs, is fingerprinted by the caller, not held
    // here), so a cursor can resume where the last call stopped.
    function advance(events, to) {
      const upto = Math.min(to == null ? events.length : to, events.length);
      for (let i = next; i < upto; i++) {
        const e = events[i];
        visAt[i] = (e.from || e.to || e.terr)
          ? { from: inGrant(e.from), to: inGrant(e.to), terr: inGrant(e.terr) }
          : NOREF;
        defs[i] = null;
        if ((e.type === "battle" || e.type === "capture") && e.to) {
          defs[i] = owner[e.to] != null ? owner[e.to] : null;
        }
        if (e.type === "capture" && e.to) {
          const prev = owner[e.to];
          if (prev !== e.player) {
            if (prev != null && sideHas(prev) && sideOwned[e.to]) {
              delete sideOwned[e.to];
              if (withRing) ringDelta(e.to, -1);
            }
            if (e.player != null && sideHas(e.player)) {
              sideOwned[e.to] = true;
              if (withRing) ringDelta(e.to, +1);
            }
          }
          owner[e.to] = e.player;
        } else if ((e.type === "boot" || e.type === "abandon" || e.type === "surrender") && e.player) {
          boots[e.player] = true;
          const wasSide = sideHas(e.player);
          for (const id in owner) {
            if (owner[id] === e.player) {
              owner[id] = NEUTRAL;
              if (wasSide && sideOwned[id]) {
                delete sideOwned[id];
                if (withRing) ringDelta(id, -1);
              }
            }
          }
        }
      }
      if (upto > next) next = upto;
      return { defs: defs, visAt: visAt, boots: boots };
    }
    return { advance: advance, defs: defs, visAt: visAt, boots: boots,
      get next() { return next; } };
  }

  function eventTimeline(events, baseOwners, adj, fog, sideHas) {
    const cursor = createTimelineCursor(baseOwners, adj, fog, sideHas);
    return cursor.advance(events, events.length);
  }

  function fallbackBaseOwners(state, events) {
    const captured = {};
    for (let i = 0; i < events.length; i++) {
      if (events[i].type === "capture" && events[i].to) captured[events[i].to] = true;
    }
    const base = {};
    for (const id in state.terr) {
      if (!captured[id]) base[id] = state.terr[id].owner;
    }
    return base;
  }

  // Log filter — verbatim port of backend/redact.js filterLog, except that
  // "mine" also covers teammates under teamplay (client.js logFilterFor:
  // observable if observable for ANY teammate), and the per-event grant
  // (visAt) is derived from the team-unioned ownership replay (D11).
  function filterLogRange(events, from, to, viewerId, fogOn, visAt, teamSet, defs, deadDefs, out) {
    out = out || [];
    const end = Math.min(to, events.length);
    for (let i = from; i < end; i++) {
      const e = Object.assign({}, events[i]); // clone before touching
      const mine = e.player === viewerId || (teamSet && teamSet.has(e.player));
      if (TRUCE_LOG_TYPES[e.type]) { if (truceParty(e, viewerId)) out.push(e); continue; } // TRUCES: parties only, any fog

      switch (e.type) {
        case "start":
        case "turn":
        case "phase":
        case "win":
          out.push(e);
          break;
        // FIX105_ROSES: the Crown changing hands is public game flow, like
        // the win it sets up — the crownTaken event carries no counts, so
        // it survives fog whole. The remaining Roses events keep the
        // default treatment (the actor, or fog off): roseSpent names the
        // spender's remaining purse, and the mercenaries / markerCapture /
        // markerRefill events carry garrison counts.
        case "crownTaken":
          out.push(e);
          break;
        // FIX102_SND: public S&D game flow. The engine's own sndView has
        // already stripped the bomb-secret events (sndBomb / sndDesignate /
        // sndPickup) per team before this filter runs; the round frame and
        // the plant are announced to the whole table (a plant is what the
        // defenders are racing), so they survive fog like "win" does. The
        // score-off shape is preserved: sndView removed `wins` from the
        // sndRoundEnd entries of a sndScore=false war before this filter.
        case "sndRound":
        case "sndRoundEnd":
        case "sndPlant":
          out.push(e);
          break;
        case "trade":
          out.push(e);
          break;
        case "draw":
          if (mine) out.push(e);
          else if (!fogOn) { delete e.card; out.push(e); }
          break;
        case "income":
          if (mine || !fogOn) out.push(e);
          break;
        case "place":
          if (mine || !fogOn || visAt[i].terr) out.push(e);
          break;
        // D10 — territory events are no longer dealt byte-identical on a
        // one-endpoint touch. The 2026-12-01 one-endpoint audit proved the
        // old entry-level rule shipped the hidden side verbatim: a battle
        // touching the ring carried the dark defender's dice/losses (its
        // unit bracket), a capture into the dark named the taker and the
        // garrison moved in, a dark base's battles carried its bracket and
        // attrition, and a cross-boundary fortify proved the dark endpoint
        // was the actor's. A PARTY to the event (the actor — `mine` — or
        // the battle-time defender of `to`, from the ownership replay)
        // still gets full detail; fog-off is unchanged. A bystander gets:
        //   battle  — the visible side's own facts, the hidden side
        //             neutralized IN PLACE (rolls emptied, losses zeroed;
        //             a hidden `to` never reports captured — that is the
        //             owner change the capture rule below drops). Fields
        //             stay present because the client log renderer
        //             dereferences atkRolls/defRolls/losses unconditionally.
        //   capture — kept only if BOTH endpoints are fully visible: the
        //             entry is itself an owner change plus a garrison
        //             count (moveIn also re-discloses the paired battle's
        //             attacking dice when `from` is dark).
        //   moveIn / fortify — kept only if BOTH endpoints are fully
        //             visible: a transfer count entangles both ends, and
        //             a fortify entails both ends are the actor's.
        case "battle": {
          if (mine || !fogOn) { out.push(e); break; }
          const defId = defs ? defs[i] : null;
          // deadDefs (D11): the legacy boot guard — a currently-booted
          // player with no boot event in the log lends no defender-party
          // grant (their post-boot "defences" were the neutral garrison's).
          if ((defId === viewerId || (teamSet && defId && teamSet.has(defId))) &&
              !(deadDefs && deadDefs[defId])) { out.push(e); break; }
          const fromVis = visAt[i].from, toVis = visAt[i].to;
          if (!fromVis && !toVis) break; // both endpoints dark AT THE TIME: dropped
          if (fromVis && toVis) { out.push(e); break; }
          if (!toVis) { e.defRolls = []; e.defLoss = 0; e.captured = false; }
          if (!fromVis) { e.atkRolls = []; e.atkLoss = 0; }
          out.push(e);
          break;
        }
        case "capture": {
          if (mine || !fogOn) { out.push(e); break; }
          const defId = defs ? defs[i] : null;
          if ((defId === viewerId || (teamSet && defId && teamSet.has(defId))) &&
              !(deadDefs && deadDefs[defId])) { out.push(e); break; }
          if (visAt[i].from && visAt[i].to) out.push(e);
          break;
        }
        case "moveIn":
        case "fortify":
          if (mine || !fogOn) { out.push(e); break; }
          if (visAt[i].from && visAt[i].to) out.push(e);
          break;
        // D11: the boot itself is public game flow (the seat's booted
        // flag ships in the player table by ruling; an empire turning
        // grey is map-visible to its neighbours). The COUNTS are the
        // booted player's own final tallies, so non-participants under
        // fog get the shell only — `mine` already covers the booted
        // player and their team. The client renders unknown log types
        // as no line (fmtEvent's default), so the shell is inert there.
        case "boot":
        case "abandon":
        case "surrender":
          // ABANDON (0041): the same public-flow treatment as boot — the
          // exit itself is public (the seat's abandoned flag ships in the
          // player table, its land turning grey is map-visible), while
          // the counts remain the exiting player's own tallies.
          // SURRENDER (0047): cascade S-18 — the vote is the table's own
          // act, so the fact of the surrender is public the same way;
          // the counts stay the surrenderer's own tallies.
          if (mine || !fogOn) out.push(e);
          else {
            delete e.territories;
            delete e.cardsRemoved;
            out.push(e);
          }
          break;
        case "elimination": {
          const participant = mine || e.by === viewerId || (teamSet && teamSet.has(e.by));
          if (participant || !fogOn) out.push(e);
          else {
            delete e.reservesCaptured;
            delete e.reservesLost;
            delete e.cardsCaptured;
            out.push(e);
          }
          break;
        }
        case "roses": {
          // FIX105_ROSES: the rose grant rides the elimination that paid
          // it, so it gets the elimination treatment — the killer and the
          // victim (and their team) see the purse move; a bystander under
          // fog gets the shell, with the amounts struck.
          const rosesParticipant = mine || e.from === viewerId || (teamSet && teamSet.has(e.from));
          if (rosesParticipant || !fogOn) out.push(e);
          else {
            delete e.gained;
            delete e.total;
            out.push(e);
          }
          break;
        }
        case "reservesOverflow":
          if (mine || !fogOn) out.push(e);
          break;
        default:
          if (mine || !fogOn) out.push(e);
          break;
      }
    }
    return out;
  }

  function filterLog(events, viewerId, fogOn, visAt, teamSet, defs, deadDefs) {
    return filterLogRange(events, 0, events.length, viewerId, fogOn, visAt, teamSet, defs, deadDefs, []);
  }
  // #166 incremental log cache helpers (see the cache note at the top
  // of createRedact). LOG_SAMPLE_EVERY fingerprints are kept every 512
  // events plus the first and last processed events.
  const LOG_SAMPLE_EVERY = 512;
  function logEntryFor(baseOwners, key) {
    let byKey = logCache.get(baseOwners);
    if (!byKey) { byKey = new Map(); logCache.set(baseOwners, byKey); }
    let entry = byKey.get(key);
    if (!entry) {
      if (byKey.size >= 64) byKey.clear();
      entry = { cursor: null, timelineLen: 0, filteredLen: 0, out: null,
        firstFp: null, lastFp: null, samples: {}, deadKey: null, fogOn: null };
      byKey.set(key, entry);
    }
    return entry;
  }
  function logPrefixValid(entry, events) {
    if (!entry.cursor || entry.timelineLen > events.length) return false;
    if (entry.timelineLen === 0) return true;
    if (logFp(events[0]) !== entry.firstFp) return false;
    if (logFp(events[entry.timelineLen - 1]) !== entry.lastFp) return false;
    for (const idx in entry.samples) {
      if (logFp(events[Number(idx)]) !== entry.samples[idx]) return false;
    }
    return true;
  }
  function logNoteAdvance(entry, events, from, to) {
    for (let i = from; i < to; i++) {
      if (i === 0) entry.firstFp = logFp(events[0]);
      if (i % LOG_SAMPLE_EVERY === 0) entry.samples[i] = logFp(events[i]);
    }
    if (to > 0) entry.lastFp = logFp(events[to - 1]);
    entry.timelineLen = to;
  }

  // initialOwners (D10, optional): the initial deal as { terrId: ownerId },
  // re-derived by the caller from the game's seed (engine.createGame is a
  // pure function of map + players + settings + seed). It feeds the
  // battle-time ownership replay that decides who counts as a PARTY to a
  // battle/capture. Callers that cannot supply it (bot decision copies,
  // tests) get the fail-closed fallback base — see battleTimeDefenders.
  function redactForPlayer(state, playerId, initialOwners) {
    if (!playerIn(state, playerId)) {
      throw new Error("redactForPlayer: unknown playerId " + JSON.stringify(playerId));
    }
    const fogOn = state.settings.fog !== "none";
    const view = engine.viewFor(state, playerId); // the fog grant, verbatim
    // D9: widen terr to the team union (never beyond it).
    view.terr = teamTerrGrant(state, playerId);
    // FIX102_DOM: the engine view masks dom hold/sec for objectives the
    // viewer's own grant cannot see; the team grant above may reveal such
    // an objective (an ally holds it). Where the final view shows the
    // objective fully and its owner is the recorded holder, restore the
    // recorded hold/sec, so a secured ally objective does not render as
    // "capturing". Enemy-held objectives stay masked: their final owner
    // is "unknown" here, never equal to the recorded holder.
    if (view.dom && state.dom) {
      for (const domId of view.dom.ids || []) {
        const dt = view.terr[domId];
        if (dt && dt.owner !== "unknown" && dt.units !== -1 && dt.owner === state.dom.hold[domId]) {
          view.dom.hold[domId] = state.dom.hold[domId];
          view.dom.sec[domId] = state.dom.sec[domId];
        }
      }
    }
    const vis = visibleSet(view.terr);
    const team = teamplayOn(state) ? teamOf(state, playerId) : null;
    const teamSet = team == null ? null : new Set(
      state.players.filter((p) => p.team != null && p.team === team).map((p) => p.id));
    const current = state.players[state.turnIdx];
    const currentId = current ? current.id : null;
    const iAmCurrent = currentId === playerId;

    const killBy = {};
    if (fogOn) {
      for (const e of state.log || []) {
        if (e.type === "elimination") killBy[e.player] = e.by;
      }
    }
    const viewerRec = playerIn(state, playerId);
    const elimHidden = function (p) {
      if (!fogOn || p.alive || p.id === playerId) return false;
      if (state.settings.teamplay && viewerRec && p.team != null && p.team === viewerRec.team) return false;
      return killBy[p.id] !== playerId;
    };
    view.players = view.players.map(function (p) {
      const base = { id: p.id, name: p.name, color: p.color };
      if (p.team !== undefined) base.team = p.team; // D6: keep the team field
      // FIX105_ROSES: the rose purse rides the player table like reserves —
      // the viewer's own balance and kill count in full; an opponent's
      // kill count is public (it is derivable from the table's elimination
      // shells: who put whom out), while their unspent balance follows
      // reserves exactly (null under fog, real when fog is off). Lazy:
      // the keys appear only on a Roses war's players, so every other
      // war's views stay byte-identical.
      if (p.roses !== undefined) {
        if (p.id === playerId) { base.roses = p.roses; base.roseKills = p.roseKills || 0; }
        else { base.roseKills = p.roseKills || 0; base.roses = fogOn ? null : p.roses; }
      }
      if (p.id === playerId) {
        return Object.assign(base, {
          cards: p.cards.slice(), reserves: p.reserves, alive: p.alive
        });
      }
      const out = Object.assign(base, {
        reserves: fogOn ? null : p.reserves, alive: elimHidden(p) ? true : p.alive
      });
      if (!fogOn) out.cardCount = p.cards.length;
      return out;
    });

    const deckCount = view.deck.length;
    delete view.deck;
    view.deckCount = deckCount;

    delete view.rngState;
    // FIX107_FOGREVEAL: the engine view carries the whole atkSeen map
    // (every player's attack history). A stored view keeps only the
    // viewer's own entry — another general's targets stay behind fog.
    if (view.atkSeen) {
      const ownSeen = view.atkSeen[playerId];
      view.atkSeen = ownSeen ? { [playerId]: ownSeen } : {};
    }
    // FIX100_SANTA_ENG: deliveries are private — only you see your
    // deliveries. The engine view already scopes view.delivered to
    // the viewer until the war ends; scope it here too (the atkSeen
    // pattern above) so a stored view never carries another
    // general's delivery list, whatever the engine hands us.
    if (view.delivered && !state.winner && state.winnerTeam === undefined) {
      const ownDlv = view.delivered[playerId];
      view.delivered = ownDlv ? { [playerId]: ownDlv } : {};
    }

    if (fogOn && !iAmCurrent) {
      view.toPlace = null;
      view.capturedThisTurn = null;
      view.fortifiesUsed = null;
    }

    // D10: the DESTINATION is the disclosure — lastCapture {from,to} for a
    // capture INTO a territory outside the viewer's grant announces that
    // the dark territory just fell, the same owner-change fact the log's
    // capture rule drops. Null it whenever `to` is not fully visible (the
    // old any-endpoint rule kept it on a visible `from`). An origin in the
    // dark alone does not null it: the fall of a VISIBLE territory is
    // already map-public, and the record carries no counts.
    if (fogOn && !iAmCurrent && view.lastCapture) {
      if (!vis[view.lastCapture.to]) {
        view.lastCapture = null;
      }
    }

    const baseOwners = initialOwners || fallbackBaseOwners(state, view.log);
    const adj = adjacencyFor(state.map);
    const sideHas = function (pid) { return pid === playerId || (teamSet && teamSet.has(pid)); };
    // #166: with a stable initialOwners object (the runner's per-game
    // cache), the timeline replay resumes from the last call and only
    // the appended slice is filtered; without one, the stock full
    // replay runs unchanged.
    let timeline = null;
    let entry = null;
    if (initialOwners) {
      const teamKey = teamSet ? Array.from(teamSet).sort().join(",") : "";
      entry = logEntryFor(baseOwners, playerId + "|" + teamKey + "|" + state.settings.fog);
      if (!logPrefixValid(entry, view.log)) {
        entry.cursor = null; entry.timelineLen = 0; entry.filteredLen = 0;
        entry.out = null; entry.samples = {}; entry.deadKey = null;
      }
      if (!entry.cursor) entry.cursor = createTimelineCursor(baseOwners, adj, state.settings.fog, sideHas);
      const advFrom = entry.timelineLen;
      entry.cursor.advance(view.log, view.log.length);
      logNoteAdvance(entry, view.log, advFrom, view.log.length);
      timeline = { defs: entry.cursor.defs, visAt: entry.cursor.visAt, boots: entry.cursor.boots };
    } else {
      timeline = eventTimeline(view.log, baseOwners, adj, state.settings.fog, sideHas);
    }
    // Legacy boot guard (D11): a player booted in the CURRENT state
    // whose boot predates the boot log event (games settled before the
    // engine wrapper logged boots) has no boot index for the replay to
    // honour, so their old land still resolves them as its battle-time
    // defender. Fail closed: void the defender-party grant for such
    // players. Their per-event grant still covers what they could
    // actually see while they held the land (pinned by the D11 legacy
    // test); logs that carry the boot event replay exactly and the
    // guard never fires.
    const deadDefs = {};
    for (let i = 0; i < state.players.length; i++) {
      const p = state.players[i];
      if ((p.booted || p.abandoned || p.surrendered) && !timeline.boots[p.id]) deadDefs[p.id] = true;
    }
    if (entry) {
      const deadKey = Object.keys(deadDefs).sort().join(",");
      if (!entry.out || entry.deadKey !== deadKey || entry.fogOn !== fogOn ||
          entry.filteredLen > view.log.length) {
        // First sight, or a retroactive input changed (deadDefs): the
        // timeline arrays are already complete, so only the filter
        // re-runs in full.
        entry.out = filterLog(view.log, playerId, fogOn, timeline.visAt, teamSet, timeline.defs, deadDefs);
        entry.filteredLen = view.log.length;
        entry.deadKey = deadKey;
        entry.fogOn = fogOn;
      } else if (entry.filteredLen < view.log.length) {
        filterLogRange(view.log, entry.filteredLen, view.log.length, playerId, fogOn,
          timeline.visAt, teamSet, timeline.defs, deadDefs, entry.out);
        entry.filteredLen = view.log.length;
      }
      view.log = entry.out.slice();
    } else {
      view.log = filterLog(view.log, playerId, fogOn, timeline.visAt, teamSet, timeline.defs, deadDefs);
    }
    return view;
  }

  function redactForSpectator(state) {
    const open = Object.assign({}, state, {
      settings: Object.assign({}, state.settings, { fog: "none" })
    });
    const view = engine.viewFor(open, null);
    view.settings = state.settings;
    if (Array.isArray(view.log)) view.log = view.log.filter((e) => !TRUCE_LOG_TYPES[e.type]); // TRUCES: never to a spectator
    delete view.rngState;
    return view;
  }

  const FORBIDDEN_KEYS = ["rngState", "seed"];

  function validateView(view, state, playerId) {
    const violations = [];
    const fogOn = state.settings.fog !== "none";

    (function walk(node, path) {
      if (!node || typeof node !== "object") return;
      for (const k in node) {
        if (FORBIDDEN_KEYS.indexOf(k) >= 0) {
          violations.push("forbidden key '" + k + "' at " + path);
        }
        walk(node[k], path + "." + k);
      }
    })(view, "view");

    if (Array.isArray(view.deck)) violations.push("deck is an array — draw order leaked");
    if (view.deckCount !== state.deck.length) {
      violations.push("deckCount " + JSON.stringify(view.deckCount) +
        " !== state deck length " + state.deck.length);
    }

    for (let i = 0; i < state.players.length; i++) {
      const sp = state.players[i];
      let vp = null;
      for (let j = 0; j < view.players.length; j++) {
        if (view.players[j].id === sp.id) vp = view.players[j];
      }
      if (!vp) { violations.push("player " + sp.id + " missing from view"); continue; }
      if (sp.id === playerId) {
        if (JSON.stringify(vp.cards) !== JSON.stringify(sp.cards)) violations.push("viewer's own hand altered");
        if (vp.reserves !== sp.reserves) violations.push("viewer's own reserves altered");
      } else {
        if (Array.isArray(vp.cards)) violations.push("opponent " + sp.id + " has a cards array (identities leaked)");
        if (!fogOn) {
          if (vp.cardCount !== sp.cards.length) violations.push("opponent " + sp.id + " cardCount wrong");
          if (vp.reserves !== sp.reserves) violations.push("opponent " + sp.id + " reserves altered at fog none");
        } else {
          if ("cardCount" in vp) violations.push("opponent " + sp.id + " has cardCount under fog");
          if (vp.reserves !== null) violations.push("opponent " + sp.id + " reserves not nulled under fog");
        }
      }
    }

    // The territory grant must be EXACTLY the (team-merged) viewFor grant.
    const grant = teamTerrGrant(state, playerId);
    if (JSON.stringify(view.terr) !== JSON.stringify(grant)) {
      violations.push("terr differs from the (team-merged) viewFor fog grant");
    }

    const log = view.log || [];
    for (let i = 0; i < log.length; i++) {
      const e = log[i];
      if (e.type === "draw" && e.player !== playerId) {
        if ("card" in e) violations.push("log draw event leaks " + e.player + "'s card");
        if (fogOn && !(teamSetHas(state, playerId, e.player))) {
          violations.push("log draw event for " + e.player + " survived under fog");
        }
      }
      if (e.type === "income" && e.player !== playerId && fogOn && !teamSetHas(state, playerId, e.player)) {
        violations.push("log income event for " + e.player + " survived under fog (amount leaks empire size)");
      }
    }

    // TRUCES: no truce, and no truce event, that the viewer is not a party to
    if (Array.isArray(view.truces)) {
      for (const t of view.truces) if (t.a !== playerId && t.b !== playerId) violations.push("truce " + t.id + " leaked to a non-party");
    }
    for (let i = 0; i < log.length; i++) {
      if (TRUCE_LOG_TYPES[log[i].type] && !truceParty(log[i], playerId)) violations.push("log " + log[i].type + " leaked to a non-party");
    }

    return { ok: violations.length === 0, violations: violations };
  }

  function teamSetHas(state, viewerId, pid) {
    if (!teamplayOn(state)) return false;
    const t = teamOf(state, viewerId);
    return t != null && teamOf(state, pid) === t;
  }

  return { redactForPlayer, redactForSpectator, validateView, teamTerrGrant };
}

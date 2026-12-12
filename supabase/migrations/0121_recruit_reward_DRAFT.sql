-- RECOMPOSE NOTE (Dec 12, 17:5x ET): live chain now ends at 20261212174450 daily_streak_claim_189.
-- Checked read-only on live: econ_post(text,uuid,text,jsonb,text) unchanged; no recruit_* objects or
-- triggers exist; no name collisions. Give this a timestamp version after the live chain when applied.
-- NOT APPLIED. Needs Tom's yes (database change) and his gold amount + weekly cap.

-- 0121_recruit_reward_DRAFT.sql — RECRUITER REWARD (growth issue #194).
--
-- *** DRAFT — NOT APPLIED. NEEDS TOM'S YES BEFORE ANYONE APPLIES IT. ***
-- Tom's ruling is still open on #194: whether to reward recruiting at all,
-- the amount and the cap. The two numbers below are PROPOSALS, marked
-- "TOM TO SET". The number 0121 is provisional: confirm the next free
-- number in the live chain at apply time (0117 is held for Santa; 0118-0120
-- are live as of Dec 12).
--
-- What it does (cosmetic economy only, GOLD.md §1.3 rule 3; settled
-- server-side through the 0005 double-entry journal like every other gold):
--  1. ATTRIBUTION, first touch. When an invite link is claimed (claim_invite
--     bumps invites.uses), an AFTER UPDATE trigger on invites records
--     (recruit = the claiming profile, inviter = invites.created_by) — but
--     only if the claimer has no seat in any OTHER server game at that
--     moment (a new online player) and has no attribution yet. claim_invite
--     itself is NOT replaced: its live body (0029 lineage, possibly changed
--     after 0058) is left untouched; the trigger only reads auth.uid().
--     Any failure inside the trigger is swallowed: a claim can never fail
--     because of this file.
--  2. AWARD, once per recruit. When a game turns 'finished' (not
--     'abandoned'), an AFTER UPDATE trigger on games pays each attributed
--     recruit's inviter once, if: the game had >= 2 human seats, the recruit
--     held a human-controlled, non-abandoned seat at the end, and the recruit
--     has never triggered an award before (unique recruit_id). This is the
--     recruit's first finished online war after the claim — it need not be
--     the invited game.
--  3. CAP. At most RECRUIT_WEEKLY_CAP paid awards per inviter per
--     America/New_York week (Monday start). Over the cap the recruit is
--     recorded as 'capped' with 0 gold and never pays later: one-time means
--     one-time. Serialized per inviter with an advisory lock.
--  4. PRIVATE NOTICE. recruit_reward_unseen() returns the CALLER's own paid,
--     unseen awards (id + gold only — no recruit name, no game);
--     recruit_reward_ack(ids) marks them seen. The client block
--     GROWTH_RECRUIT1 calls these; today they do not exist, so the client
--     is inert (404 -> stops).
--
-- Proposed numbers (TOM TO SET):
--   amount 100 gold per recruit. Sizing vs GOLD.md §1.3 at the 1.25x payout
--   ruling (Dec 10): one finished human war is worth ~137 gold per seat on
--   average (110 x 1.25), a win 187. 100 is under one average game and about
--   half a win: "orders redirect play, they don't outpay it" applies here too.
--   cap 3 paid recruits per inviter per week = at most 300/week, about two
--   average games. An alt costs a verified email AND a full human online war
--   (~26-30 rounds) per 100 gold, and the cap bounds even that.
--
-- Abuse notes (GOLD.md §4 posture: friend scale, the ledger is the
-- enforcement): journal kind 'recruit-reward', idempotency key
-- 'recruit:<recruit uuid>', so every award is one query away; self-invites
-- are impossible (the host is already seated; the trigger also refuses
-- uid = created_by); public-seat joins (join_public) never attribute.
--
-- NOT IN: no backfill. invites rows do not record who claimed them, so
-- claims made before this file applies cannot be attributed honestly.
--
-- PRE-APPLY CHECKLIST (read-only; run before applying, compare by eye):
--   select pg_get_functiondef(p.oid) from pg_proc p where p.proname = 'claim_invite';
--     -> must still contain "update public.invites set uses = uses + 1 where id = inv.id"
--   select column_name from information_schema.columns
--    where table_schema='public' and table_name='seats'
--      and column_name in ('profile_id','is_bot','control','abandoned');      -> 4 rows
--   select pg_get_functiondef('public.econ_post(text,uuid,text,jsonb,text)'::regprocedure);
--   select pg_get_functiondef('public.econ_ensure_starter(uuid)'::regprocedure);
--   select tgname from pg_trigger where tgrelid in ('public.games'::regclass,'public.invites'::regclass) and not tgisinternal;
--   select to_regclass('public.recruit_attributions'), to_regclass('public.recruit_rewards');  -> both null
--   select conname, pg_get_constraintdef(oid) from pg_constraint where conrelid='public.games'::regclass and contype='c';
--     -> 'finished' still a status value

-- ---------------------------------------------------------------- constants (TOM TO SET)
create or replace function public.recruit_reward_amount() returns int
language sql immutable as $$ select 100 $$;          -- TOM TO SET (proposal: 100 gold)
create or replace function public.recruit_reward_weekly_cap() returns int
language sql immutable as $$ select 3 $$;            -- TOM TO SET (proposal: 3 per inviter per NY week)

-- ---------------------------------------------------------------- 1. attribution
create table if not exists public.recruit_attributions (
  recruit_id  uuid primary key references public.profiles(id) on delete cascade,
  inviter_id  uuid not null references public.profiles(id) on delete cascade,
  invite_id   uuid references public.invites(id) on delete set null,
  game_id     uuid references public.games(id) on delete set null,
  claimed_at  timestamptz not null default now(),
  check (recruit_id <> inviter_id)
);
create index if not exists recruit_attributions_inviter_idx on public.recruit_attributions (inviter_id);
alter table public.recruit_attributions enable row level security;   -- no policies: server-only
revoke all on public.recruit_attributions from anon, authenticated;
grant all on public.recruit_attributions to service_role;

create or replace function public.recruit_attribute() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid;
begin
  begin
    uid := auth.uid();
    if uid is null or uid = new.created_by then return null; end if;
    if exists (select 1 from public.recruit_attributions where recruit_id = uid) then return null; end if;
    -- a recruit is a player new to online wars: no seat in any other server game
    if exists (select 1 from public.seats s where s.profile_id = uid and s.game_id <> new.game_id) then return null; end if;
    -- the claim itself must have seated them in this invite's game
    if not exists (select 1 from public.seats s where s.profile_id = uid and s.game_id = new.game_id) then return null; end if;
    insert into public.recruit_attributions (recruit_id, inviter_id, invite_id, game_id)
    values (uid, new.created_by, new.id, new.game_id)
    on conflict (recruit_id) do nothing;
  exception when others then
    raise warning 'recruit_attribute skipped: %', sqlerrm;   -- never fail a claim
  end;
  return null;
end $$;
revoke all on function public.recruit_attribute() from public, anon, authenticated;

drop trigger if exists invites_recruit_attribute on public.invites;
create trigger invites_recruit_attribute after update of uses on public.invites
  for each row when (new.uses > old.uses)
  execute function public.recruit_attribute();

-- ---------------------------------------------------------------- 2. awards (booking + private notice state)
create table if not exists public.recruit_rewards (
  id          uuid primary key default gen_random_uuid(),
  recruit_id  uuid not null unique references public.profiles(id) on delete cascade,
  inviter_id  uuid not null references public.profiles(id) on delete cascade,
  game_id     uuid references public.games(id) on delete set null,
  status      text not null check (status in ('paid', 'capped')),
  gold        int  not null default 0 check (gold >= 0),
  week_ny     date not null,
  created_at  timestamptz not null default now(),
  seen_at     timestamptz
);
create index if not exists recruit_rewards_inviter_week_idx on public.recruit_rewards (inviter_id, week_ny);
alter table public.recruit_rewards enable row level security;
drop policy if exists recruit_rewards_own on public.recruit_rewards;
create policy recruit_rewards_own on public.recruit_rewards for select to authenticated
  using (inviter_id = auth.uid());
revoke all on public.recruit_rewards from anon, authenticated;
grant all on public.recruit_rewards to service_role;   -- clients go through the two RPCs below

create or replace function public.recruit_reward_settle(p_game uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  g public.games%rowtype;
  humans int;
  r record;
  wk date := date_trunc('week', now() at time zone 'America/New_York')::date;
  paid int;
  amt int := public.recruit_reward_amount();
begin
  select * into g from public.games where id = p_game;
  if not found or g.status <> 'finished' then return; end if;
  select count(*) into humans from public.seats s
   where s.game_id = p_game and s.profile_id is not null and not s.is_bot;
  if humans < 2 then return; end if;                       -- a real war, not a bot game
  for r in
    select s.profile_id as recruit_id, a.inviter_id
      from public.seats s
      join public.recruit_attributions a on a.recruit_id = s.profile_id
     where s.game_id = p_game and s.profile_id is not null and not s.is_bot
       and s.control = 'human' and not coalesce(s.abandoned, false)
       and not exists (select 1 from public.recruit_rewards rr where rr.recruit_id = s.profile_id)
  loop
    begin
      perform pg_advisory_xact_lock(hashtextextended('recruit-reward:' || r.inviter_id::text, 0));
      select count(*) into paid from public.recruit_rewards
       where inviter_id = r.inviter_id and week_ny = wk and status = 'paid';
      if paid < public.recruit_reward_weekly_cap() and amt > 0 then
        perform public.econ_ensure_starter(r.inviter_id);
        perform public.econ_post('recruit-reward', p_game, 'recruit:' || r.recruit_id::text,
          jsonb_build_array(
            jsonb_build_object('account', 'MINT', 'amount', -amt),
            jsonb_build_object('account', 'USER:' || r.inviter_id::text, 'amount', amt)),
          'Recruiter reward: a recruit finished their first war');
        insert into public.recruit_rewards (recruit_id, inviter_id, game_id, status, gold, week_ny)
        values (r.recruit_id, r.inviter_id, p_game, 'paid', amt, wk)
        on conflict (recruit_id) do nothing;
      else
        insert into public.recruit_rewards (recruit_id, inviter_id, game_id, status, gold, week_ny)
        values (r.recruit_id, r.inviter_id, p_game, 'capped', 0, wk)
        on conflict (recruit_id) do nothing;
      end if;
    exception when others then
      raise warning 'recruit_reward_settle skipped one recruit: %', sqlerrm;
    end;
  end loop;
end $$;
revoke all on function public.recruit_reward_settle(uuid) from public, anon, authenticated;
grant execute on function public.recruit_reward_settle(uuid) to service_role;

create or replace function public.recruit_reward_trigger() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  begin
    perform public.recruit_reward_settle(new.id);
  exception when others then
    raise warning 'recruit_reward_trigger skipped: %', sqlerrm;   -- never fail a game finish
  end;
  return null;
end $$;
revoke all on function public.recruit_reward_trigger() from public, anon, authenticated;

drop trigger if exists games_recruit_reward on public.games;
create trigger games_recruit_reward after update of status on public.games
  for each row
  when (old.status is distinct from new.status and new.status = 'finished')
  execute function public.recruit_reward_trigger();

-- ---------------------------------------------------------------- 3. the inviter's private notice
create or replace function public.recruit_reward_unseen() returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', rr.id, 'gold', rr.gold) order by rr.created_at), '[]'::jsonb)
    from public.recruit_rewards rr
   where rr.inviter_id = auth.uid() and rr.status = 'paid' and rr.seen_at is null
$$;
revoke all on function public.recruit_reward_unseen() from public, anon;
grant execute on function public.recruit_reward_unseen() to authenticated, service_role;

create or replace function public.recruit_reward_ack(p_ids uuid[]) returns int
language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid(); n int;
begin
  if uid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  update public.recruit_rewards set seen_at = now()
   where inviter_id = uid and id = any (coalesce(p_ids, '{}'::uuid[])) and seen_at is null;
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.recruit_reward_ack(uuid[]) from public, anon;
grant execute on function public.recruit_reward_ack(uuid[]) to authenticated, service_role;

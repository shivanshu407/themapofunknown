/*
 * The database behind the theories on The Map of the Unknown.
 *
 * Paste the whole file into the SQL editor of the Supabase project and run it. Running it again is safe:
 * it keeps what visitors have written and only brings the functions up to date.
 *
 * The tables live in a schema of their own, "motu", which Supabase does not publish. The site reaches them only
 * through the motu_ functions below, and only with the project's secret key. The publishable key can do nothing here.
 * Every rule about what a theory may say is in api/theories.js. This file keeps the counts right.
 *
 * No address, browser token or email is ever sent here, only keyed hashes of the first two, and each hash expires.
 */

create schema if not exists motu;

create table if not exists motu.theories (
  id text collate "C" primary key check (id ~ '^[0-9a-z]{18}$'), -- starts with the time, so ids sort by age
  q text not null,
  text text not null check (length(text) <= 1200),
  name text not null default '' check (length(name) <= 80),
  at bigint not null, -- milliseconds since 1970
  backs integer not null default 0 check (backs >= 0),
  reports integer not null default 0 check (reports >= 0),
  hidden boolean not null default false,
  kept boolean not null default false -- the owner looked at the reports and decided it stays
);
create index if not exists theories_by_backs on motu.theories (q, backs desc, id desc) where not hidden;
create index if not exists theories_by_age on motu.theories (q, id desc) where not hidden;
create index if not exists theories_popular on motu.theories (backs desc, id desc) where not hidden;

-- Backings of the scientific ideas, whose wording lives with the site.
create table if not exists motu.ideas (
  q text not null,
  idea text not null,
  backs integer not null default 0 check (backs >= 0),
  primary key (q, idea)
);

-- Who has already backed or reported what. One row for the browser and one for the address, each naming the other.
create table if not exists motu.claims (
  key text primary key,
  pair text not null,
  expires timestamptz not null
);
create index if not exists claims_expire on motu.claims (expires);

-- Words posted lately, so that the same ones are not posted twice.
create table if not exists motu.repeats (
  key text primary key,
  theory text not null,
  author text not null,
  expires timestamptz not null
);
create index if not exists repeats_expire on motu.repeats (expires);

-- Counts for the rate limits.
create table if not exists motu.limits (
  key text primary key,
  n integer not null default 1,
  expires timestamptz not null
);
create index if not exists limits_expire on motu.limits (expires);

alter table motu.theories enable row level security;
alter table motu.ideas enable row level security;
alter table motu.claims enable row level security;
alter table motu.repeats enable row level security;
alter table motu.limits enable row level security;

/* ---------- reading ---------- */

create or replace function motu.public_theory(t motu.theories) returns jsonb
language sql immutable set search_path = '' as $$
  select jsonb_build_object('id', t.id, 'text', t.text, 'name', t.name, 'at', t.at, 'backs', t.backs)
$$;

create or replace function public.motu_read(p_q text, p_newest boolean, p_page integer) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'ideas', (select coalesce(jsonb_object_agg(i.idea, i.backs), '{}') from motu.ideas i where i.q = p_q and i.backs > 0),
    'theories', case when p_newest then (
      select coalesce(jsonb_agg(motu.public_theory(t) order by t.id desc), '[]') from (
        select * from motu.theories where q = p_q and not hidden order by id desc limit p_page) t
    ) else (
      select coalesce(jsonb_agg(motu.public_theory(t) order by t.backs desc, t.id desc), '[]') from (
        select * from motu.theories where q = p_q and not hidden order by backs desc, id desc limit p_page) t
    ) end,
    'total', (select count(*) from motu.theories where q = p_q and not hidden))
$$;

create or replace function public.motu_popular(p_page integer) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'theories', (
      select coalesce(jsonb_agg(jsonb_build_object('q', t.q) || motu.public_theory(t) order by t.backs desc, t.id desc), '[]') from (
        select * from motu.theories where not hidden order by backs desc, id desc limit p_page) t),
    'totals', jsonb_build_object(
      'theories', (select count(*) from motu.theories where not hidden),
      'backings', (select coalesce(sum(backs), 0) from motu.theories where not hidden) + (select coalesce(sum(backs), 0) from motu.ideas)))
$$;

/* ---------- visitors' actions ---------- */

-- Counts one more try under each key and returns the new counts in the same order.
create or replace function public.motu_limit(p_keys text[], p_seconds integer[]) returns integer[]
language plpgsql security definer set search_path = '' as $$
declare counts integer[] := '{}'; count integer;
begin
  for i in 1 .. cardinality(p_keys) loop
    insert into motu.limits as l (key, expires) values (p_keys[i], now() + make_interval(secs => p_seconds[i]))
    on conflict (key) do update set
      n = case when l.expires < now() then 1 else l.n + 1 end,
      expires = case when l.expires < now() then excluded.expires else l.expires end
    returning n into count;
    counts := counts || count;
  end loop;
  return counts;
end $$;

create or replace function public.motu_forgive(p_key text) returns void
language sql security definer set search_path = '' as $$
  delete from motu.limits where key = p_key
$$;

-- Returns {"theory": …} for a new theory. The same words again give {"repeat": true}, with the first theory as well
-- if this browser wrote it and it is on show, because then the first answer was probably lost on the way back.
create or replace function public.motu_post(
  p_id text, p_q text, p_text text, p_name text, p_at bigint, p_words text, p_author text, p_seconds integer
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare made motu.theories;
begin
  insert into motu.repeats as r (key, theory, author, expires)
  values (p_words, p_id, p_author, now() + make_interval(secs => p_seconds))
  on conflict (key) do update set theory = excluded.theory, author = excluded.author, expires = excluded.expires
  where r.expires < now();
  if not found then
    select t.* into made from motu.repeats r join motu.theories t on t.id = r.theory
    where r.key = p_words and r.author = p_author and t.q = p_q and not t.hidden;
    return jsonb_build_object('repeat', true, 'theory', case when made.id is not null then motu.public_theory(made) end);
  end if;
  insert into motu.theories (id, q, text, name, at) values (p_id, p_q, p_text, p_name, p_at) returning * into made;
  return jsonb_build_object('theory', motu.public_theory(made));
end $$;

-- One claim for the browser and one for the address. Both must be new, so clearing a browser's storage or changing
-- networks is not enough on its own to count twice. Returns 'new', or whose claim was in the way.
create or replace function motu.claim(p_token text, p_address text, p_token_seconds integer, p_address_seconds integer) returns text
language plpgsql set search_path = '' as $$
begin
  insert into motu.claims as c (key, pair, expires) values (p_token, p_address, now() + make_interval(secs => p_token_seconds))
  on conflict (key) do update set pair = excluded.pair, expires = excluded.expires where c.expires < now();
  if not found then return 'browser'; end if;
  insert into motu.claims as c (key, pair, expires) values (p_address, p_token, now() + make_interval(secs => p_address_seconds))
  on conflict (key) do update set pair = excluded.pair, expires = excluded.expires where c.expires < now();
  if not found then
    delete from motu.claims where key = p_token;
    return 'address';
  end if;
  return 'new';
end $$;

-- Returns {"claim": "new", "backs": 3}. "backs" is null, and nothing is kept, if the theory is not on show.
create or replace function public.motu_back(
  p_q text, p_kind text, p_item text, p_token text, p_address text, p_token_seconds integer, p_address_seconds integer
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare claimed text; total integer;
begin
  claimed := motu.claim(p_token, p_address, p_token_seconds, p_address_seconds);
  if claimed <> 'new' then return jsonb_build_object('claim', claimed); end if;
  if p_kind = 'idea' then
    insert into motu.ideas as i (q, idea, backs) values (p_q, p_item, 1)
    on conflict (q, idea) do update set backs = i.backs + 1 returning backs into total;
  else
    update motu.theories set backs = backs + 1 where id = p_item and q = p_q and not hidden returning backs into total;
    if not found then delete from motu.claims where key in (p_token, p_address); end if;
  end if;
  return jsonb_build_object('claim', claimed, 'backs', total);
end $$;

-- Returns {"already": true} if this browser was not backing it. "backs" is null for a theory hidden meanwhile,
-- whose tally is still put right in case the owner restores it.
create or replace function public.motu_unback(p_q text, p_kind text, p_item text, p_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare address text; total integer; shown boolean := true;
begin
  delete from motu.claims where key = p_token and expires >= now() returning pair into address;
  if not found then return jsonb_build_object('already', true); end if;
  delete from motu.claims where key = address and pair = p_token;
  if p_kind = 'idea' then
    update motu.ideas set backs = greatest(backs - 1, 0) where q = p_q and idea = p_item returning backs into total;
  else
    update motu.theories set backs = greatest(backs - 1, 0) where id = p_item and q = p_q returning backs, not hidden into total, shown;
  end if;
  return jsonb_build_object('backs', case when shown then total end);
end $$;

-- Returns {"found": false}, {"already": true} or {"hidden": true or false}.
create or replace function public.motu_report(
  p_q text, p_id text, p_token text, p_address text, p_token_seconds integer, p_address_seconds integer, p_enough integer
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare gone boolean;
begin
  perform 1 from motu.theories where id = p_id and q = p_q and not hidden for update;
  if not found then return jsonb_build_object('found', false); end if;
  if motu.claim(p_token, p_address, p_token_seconds, p_address_seconds) <> 'new' then
    return jsonb_build_object('already', true);
  end if;
  update motu.theories set reports = reports + 1, hidden = not kept and reports + 1 >= p_enough where id = p_id returning hidden into gone;
  return jsonb_build_object('hidden', gone);
end $$;

/* ---------- the owner's actions ---------- */

create or replace function motu.owner_theory(t motu.theories) returns jsonb
language sql immutable set search_path = '' as $$
  select motu.public_theory(t) || jsonb_build_object('q', t.q, 'hidden', t.hidden, 'kept', t.kept, 'reports', t.reports)
$$;

-- Hidden by reports comes before hidden by the owner, because only the first kind is waiting for a decision.
create or replace function public.motu_list(p_from integer, p_page integer) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'hidden', (
      select coalesce(jsonb_agg(motu.owner_theory(t) order by t.reports > 0 desc, t.id desc), '[]') from (
        select * from motu.theories where hidden order by reports > 0 desc, id desc limit 200) t),
    'reported', (
      select coalesce(jsonb_agg(motu.owner_theory(t) order by t.reports desc, t.id desc), '[]') from (
        select * from motu.theories where not hidden and reports > 0 order by reports desc, id desc limit 200) t),
    'newest', (
      select coalesce(jsonb_agg(motu.owner_theory(t) order by t.id desc), '[]') from (
        select * from motu.theories order by id desc offset p_from limit p_page) t),
    'total', (select count(*) from motu.theories),
    'visible', (select count(*) from motu.theories where not hidden))
$$;

-- Restoring marks a theory as kept, so later reports are listed but cannot hide it again. Returns false if it is gone.
create or replace function public.motu_decide(p_action text, p_q text, p_id text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if p_action = 'delete' then
    delete from motu.theories where id = p_id and q = p_q;
    return found or not exists (select 1 from motu.theories where id = p_id);
  elsif p_action in ('hide', 'restore') then
    update motu.theories set hidden = p_action = 'hide', kept = p_action = 'restore', reports = 0 where id = p_id and q = p_q;
    return found;
  end if;
  raise exception 'unknown action';
end $$;

-- Clears out what has expired. The site asks for this once a day.
create or replace function public.motu_tidy() returns void
language sql security definer set search_path = '' as $$
  delete from motu.claims where expires < now();
  delete from motu.repeats where expires < now();
  delete from motu.limits where expires < now();
$$;

/* ---------- who may do what ---------- */

revoke all on schema motu from public, anon, authenticated, service_role;
revoke all on all tables in schema motu from public, anon, authenticated, service_role;
revoke all on all functions in schema motu from public, anon, authenticated, service_role;

do $$
declare f regprocedure;
begin
  for f in select p.oid::regprocedure from pg_catalog.pg_proc p
    where p.pronamespace = 'public'::regnamespace and p.proname like 'motu\_%'
  loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;

-- Tells Supabase's API that the functions are there.
notify pgrst, 'reload schema';

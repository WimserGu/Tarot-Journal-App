-- Make DrawSession parent/card persistence atomic and saved card snapshots immutable.
-- This is a coordinated cutover: authenticated clients write only through the two RPCs below.

alter table public.draw_sessions
  add column version bigint not null default 0,
  add constraint draw_sessions_version_check check (version >= 0);

comment on column public.draw_sessions.version is
  'Internal optimistic concurrency field. It is not a user-visible revision and must never be shown in product UI.';

create function public.validate_draw_session_card_snapshot(
  p_cards jsonb,
  p_allow_empty boolean
) returns jsonb
language plpgsql
immutable
security invoker
set search_path = ''
as $$
declare
  v_normalized jsonb;
begin
  if p_cards is null or jsonb_typeof(p_cards) <> 'array' then
    raise exception 'cards must be an array' using errcode = '22023';
  end if;

  if not p_allow_empty and jsonb_array_length(p_cards) = 0 then
    raise exception 'saved draw sessions require at least one card' using errcode = '22023';
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_cards) as item(card)
    where jsonb_typeof(item.card) <> 'object'
  ) then
    raise exception 'each card must be an object' using errcode = '22023';
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_cards) as item(card)
    cross join lateral jsonb_object_keys(item.card) as key(name)
    where key.name not in (
      'tarot_card_id',
      'position_index',
      'spread_position_id',
      'position_snapshot',
      'orientation',
      'reversal_expression',
      'source'
    )
  ) then
    raise exception 'card payload contains a server-owned or unknown field' using errcode = '22023';
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_cards) as item(card)
    where item.card->>'tarot_card_id' is null
      or item.card->>'tarot_card_id' !~ '^[0-9]+$'
      or (item.card->>'tarot_card_id')::integer not between 0 and 77
      or item.card->>'position_index' is null
      or item.card->>'position_index' !~ '^[0-9]+$'
      or item.card->>'spread_position_id' is null
      or char_length(btrim(item.card->>'spread_position_id')) = 0
      or item.card->>'position_snapshot' is null
      or char_length(btrim(item.card->>'position_snapshot')) not between 1 and 120
      or item.card->>'orientation' not in ('upright', 'reversed')
      or item.card->>'source' not in ('drawn', 'manual')
      or (
        item.card->>'reversal_expression' is not null
        and item.card->>'reversal_expression' not in ('underexpressed', 'overexpressed')
      )
      or (
        item.card->>'orientation' = 'upright'
        and item.card->>'reversal_expression' is not null
      )
  ) then
    raise exception 'invalid draw session card snapshot' using errcode = '22023';
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_cards) as item(card)
    group by (item.card->>'position_index')::integer
    having count(*) > 1
  ) then
    raise exception 'draw session card positions must be unique' using errcode = '22023';
  end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'tarot_card_id', (item.card->>'tarot_card_id')::integer,
        'position_index', (item.card->>'position_index')::integer,
        'spread_position_id', btrim(item.card->>'spread_position_id'),
        'position_snapshot', btrim(item.card->>'position_snapshot'),
        'orientation', item.card->>'orientation',
        'reversal_expression', item.card->>'reversal_expression',
        'source', item.card->>'source'
      ) order by (item.card->>'position_index')::integer
    ),
    '[]'::jsonb
  )
  into v_normalized
  from jsonb_array_elements(p_cards) as item(card);

  return v_normalized;
end
$$;

create function public.draw_session_card_snapshot(p_draw_session_id uuid)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'tarot_card_id', card.tarot_card_id,
        'position_index', card.position_index,
        'spread_position_id', card.spread_position_id,
        'position_snapshot', card.position_snapshot,
        'orientation', card.orientation,
        'reversal_expression', card.reversal_expression,
        'source', card.source
      ) order by card.position_index
    ),
    '[]'::jsonb
  )
  from public.draw_session_cards as card
  where card.draw_session_id = p_draw_session_id
$$;

create or replace function public.enforce_draw_session_card_lifecycle()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_draw_session_id uuid;
  v_parent_status text;
begin
  -- A child delete invoked by the parent foreign-key cascade is the one allowed
  -- exception to draft-only child mutation.
  if tg_op = 'DELETE' and pg_trigger_depth() > 1 then
    return old;
  end if;

  if tg_op = 'UPDATE' then
    if new.user_id is distinct from old.user_id
      or new.draw_session_id is distinct from old.draw_session_id then
      raise exception 'draw session card ownership and parent are immutable' using errcode = '22023';
    end if;
  end if;

  v_draw_session_id := case when tg_op = 'DELETE' then old.draw_session_id else new.draw_session_id end;

  select session.status
  into v_parent_status
  from public.draw_sessions as session
  where session.id = v_draw_session_id
  for update;

  if not found then
    raise exception 'draw session not found' using errcode = 'P0002';
  end if;

  if v_parent_status <> 'draft' then
    raise exception 'draw session cards are immutable unless the parent is draft' using errcode = '22023';
  end if;

  return case when tg_op = 'DELETE' then old else new end;
end
$$;

create trigger draw_session_cards_enforce_lifecycle
before insert or update or delete on public.draw_session_cards
for each row execute function public.enforce_draw_session_card_lifecycle();

create or replace function public.enforce_draw_session_lifecycle()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if new.id is distinct from old.id or new.user_id is distinct from old.user_id then
    raise exception 'draw session identity and ownership are immutable' using errcode = '22023';
  end if;
  if old.status = 'saved' then
    raise exception 'saved draw sessions are immutable' using errcode = '22023';
  end if;
  if old.status = 'discarded' then
    raise exception 'discarded draw sessions cannot be reopened' using errcode = '22023';
  end if;
  if new.status = 'saved' then
    if new.linked_reading_id is null then
      raise exception 'saved draw sessions require a linked reading' using errcode = '22023';
    end if;
    if not exists (
      select 1
      from public.readings as reading
      where reading.id = new.linked_reading_id
        and reading.user_id = new.user_id
    ) then
      raise exception 'linked reading not found' using errcode = '22023';
    end if;
    if not exists (
      select 1
      from public.draw_session_cards as card
      where card.draw_session_id = new.id
    ) then
      raise exception 'saved draw sessions require at least one card' using errcode = '22023';
    end if;
  end if;
  return new;
end
$$;

create function public.persist_draw_session_draft(
  p_draw_session_id uuid,
  p_expected_version bigint,
  p_spread_id text,
  p_configuration jsonb,
  p_cards jsonb
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_session public.draw_sessions%rowtype;
  v_cards jsonb;
  v_snapshot_matches boolean;
begin
  if v_user_id is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;
  if p_configuration is null or jsonb_typeof(p_configuration) <> 'object' then
    raise exception 'configuration must be an object' using errcode = '22023';
  end if;
  if (p_draw_session_id is null) <> (p_expected_version is null) then
    raise exception 'session id and expected version must both be null or both be provided' using errcode = '22023';
  end if;

  v_cards := public.validate_draw_session_card_snapshot(p_cards, true);

  if p_draw_session_id is null then
    -- Serialize create/retry attempts for this owner before checking the
    -- one-active-draft invariant.
    perform pg_catalog.pg_advisory_xact_lock(
      pg_catalog.hashtextextended(v_user_id::text, 0)
    );

    select session.*
    into v_session
    from public.draw_sessions as session
    where session.user_id = v_user_id
      and session.status = 'draft'
    for update;

    if found then
      v_snapshot_matches := v_session.spread_id is not distinct from p_spread_id
        and v_session.configuration = p_configuration
        and public.draw_session_card_snapshot(v_session.id) = v_cards;
      if not v_snapshot_matches then
        raise exception 'an active draw session draft already exists' using errcode = '23505';
      end if;
    else
      insert into public.draw_sessions(user_id, spread_id, configuration, status, linked_reading_id, version)
      values(v_user_id, p_spread_id, p_configuration, 'draft', null, 0)
      returning * into v_session;

      insert into public.draw_session_cards(
        user_id,
        draw_session_id,
        tarot_card_id,
        position_index,
        spread_position_id,
        position_snapshot,
        orientation,
        reversal_expression,
        source
      )
      select
        v_user_id,
        v_session.id,
        (card->>'tarot_card_id')::smallint,
        (card->>'position_index')::integer,
        card->>'spread_position_id',
        card->>'position_snapshot',
        card->>'orientation',
        card->>'reversal_expression',
        card->>'source'
      from jsonb_array_elements(v_cards) as item(card);
    end if;
  else
    select session.*
    into v_session
    from public.draw_sessions as session
    where session.id = p_draw_session_id
      and session.user_id = v_user_id
    for update;

    if not found then
      raise exception 'draw session not found' using errcode = 'P0002';
    end if;
    if v_session.status <> 'draft' then
      raise exception 'only draft draw sessions can be persisted' using errcode = '22023';
    end if;

    v_snapshot_matches := v_session.spread_id is not distinct from p_spread_id
      and v_session.configuration = p_configuration
      and public.draw_session_card_snapshot(v_session.id) = v_cards;

    if v_session.version <> p_expected_version then
      if not v_snapshot_matches then
        raise exception 'draw session version conflict' using errcode = '40001';
      end if;
    elsif not v_snapshot_matches then
      delete from public.draw_session_cards as card
      where card.draw_session_id = v_session.id;

      insert into public.draw_session_cards(
        user_id,
        draw_session_id,
        tarot_card_id,
        position_index,
        spread_position_id,
        position_snapshot,
        orientation,
        reversal_expression,
        source
      )
      select
        v_user_id,
        v_session.id,
        (card->>'tarot_card_id')::smallint,
        (card->>'position_index')::integer,
        card->>'spread_position_id',
        card->>'position_snapshot',
        card->>'orientation',
        card->>'reversal_expression',
        card->>'source'
      from jsonb_array_elements(v_cards) as item(card);

      update public.draw_sessions as session
      set spread_id = p_spread_id,
          configuration = p_configuration,
          version = session.version + 1
      where session.id = v_session.id
      returning session.* into v_session;
    end if;
  end if;

  select session.* into v_session
  from public.draw_sessions as session
  where session.id = v_session.id;

  return jsonb_build_object(
    'session', to_jsonb(v_session),
    'cards', public.draw_session_card_snapshot(v_session.id)
  );
end
$$;

comment on function public.persist_draw_session_draft(uuid,bigint,text,jsonb,jsonb) is
  'Atomically creates or replaces a draft DrawSession snapshot. Version and canonical equality are internal retry/concurrency details and must never appear in product UI.';

create function public.finalize_draw_session(
  p_draw_session_id uuid,
  p_expected_version bigint,
  p_linked_reading_id uuid,
  p_spread_id text,
  p_configuration jsonb,
  p_cards jsonb
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_session public.draw_sessions%rowtype;
  v_cards jsonb;
  v_snapshot_matches boolean;
begin
  if v_user_id is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;
  if p_draw_session_id is null or p_expected_version is null or p_linked_reading_id is null then
    raise exception 'session id, expected version, and linked reading are required' using errcode = '22023';
  end if;
  if p_configuration is null or jsonb_typeof(p_configuration) <> 'object' then
    raise exception 'configuration must be an object' using errcode = '22023';
  end if;

  v_cards := public.validate_draw_session_card_snapshot(p_cards, false);

  select session.*
  into v_session
  from public.draw_sessions as session
  where session.id = p_draw_session_id
    and session.user_id = v_user_id
  for update;

  if not found then
    raise exception 'draw session not found' using errcode = 'P0002';
  end if;

  v_snapshot_matches := v_session.spread_id is not distinct from p_spread_id
    and v_session.configuration = p_configuration
    and public.draw_session_card_snapshot(v_session.id) = v_cards;

  if v_session.status = 'saved' then
    if v_session.linked_reading_id = p_linked_reading_id and v_snapshot_matches then
      return jsonb_build_object(
        'session', to_jsonb(v_session),
        'cards', public.draw_session_card_snapshot(v_session.id)
      );
    end if;
    raise exception 'saved draw sessions are immutable' using errcode = '22023';
  end if;
  if v_session.status = 'discarded' then
    raise exception 'discarded draw sessions cannot be finalized' using errcode = '22023';
  end if;

  if not exists (
    select 1
    from public.readings as reading
    where reading.id = p_linked_reading_id
      and reading.user_id = v_user_id
  ) then
    raise exception 'linked reading not found' using errcode = 'P0002';
  end if;

  if v_session.version <> p_expected_version and not v_snapshot_matches then
    raise exception 'draw session version conflict' using errcode = '40001';
  end if;

  if not v_snapshot_matches then
    delete from public.draw_session_cards as card
    where card.draw_session_id = v_session.id;

    insert into public.draw_session_cards(
      user_id,
      draw_session_id,
      tarot_card_id,
      position_index,
      spread_position_id,
      position_snapshot,
      orientation,
      reversal_expression,
      source
    )
    select
      v_user_id,
      v_session.id,
      (card->>'tarot_card_id')::smallint,
      (card->>'position_index')::integer,
      card->>'spread_position_id',
      card->>'position_snapshot',
      card->>'orientation',
      card->>'reversal_expression',
      card->>'source'
    from jsonb_array_elements(v_cards) as item(card);
  end if;

  update public.draw_sessions as session
  set spread_id = p_spread_id,
      configuration = p_configuration,
      status = 'saved',
      linked_reading_id = p_linked_reading_id,
      version = session.version + 1
  where session.id = v_session.id
  returning session.* into v_session;

  return jsonb_build_object(
    'session', to_jsonb(v_session),
    'cards', public.draw_session_card_snapshot(v_session.id)
  );
end
$$;

comment on function public.finalize_draw_session(uuid,bigint,uuid,text,jsonb,jsonb) is
  'Atomically replaces the final snapshot and marks a DrawSession saved. Version and canonical equality are internal and never user-visible.';

revoke all on function public.validate_draw_session_card_snapshot(jsonb,boolean) from public, anon, authenticated;
revoke all on function public.draw_session_card_snapshot(uuid) from public, anon, authenticated;
revoke all on function public.enforce_draw_session_card_lifecycle() from public, anon, authenticated;
revoke all on function public.enforce_draw_session_lifecycle() from public, anon, authenticated;
revoke all on function public.persist_draw_session_draft(uuid,bigint,text,jsonb,jsonb) from public, anon, authenticated;
revoke all on function public.finalize_draw_session(uuid,bigint,uuid,text,jsonb,jsonb) from public, anon, authenticated;

grant execute on function public.persist_draw_session_draft(uuid,bigint,text,jsonb,jsonb) to authenticated;
grant execute on function public.finalize_draw_session(uuid,bigint,uuid,text,jsonb,jsonb) to authenticated;

drop policy if exists draw_sessions_insert_own on public.draw_sessions;
drop policy if exists draw_sessions_update_own on public.draw_sessions;
drop policy if exists draw_session_cards_insert_own on public.draw_session_cards;
drop policy if exists draw_session_cards_update_own on public.draw_session_cards;
drop policy if exists draw_session_cards_delete_own on public.draw_session_cards;

revoke all privileges on table public.draw_sessions from anon, authenticated;
revoke all privileges on table public.draw_session_cards from anon, authenticated;
grant select, delete on table public.draw_sessions to authenticated;
grant select on table public.draw_session_cards to authenticated;

comment on table public.draw_sessions is
  'User-owned DrawSession parents. Authenticated mutation is RPC-only; whole-session deletion remains owner-controlled.';
comment on table public.draw_session_cards is
  'Complete DrawSession card snapshots. Child rows are mutable only while their parent is draft and only through DrawSession RPCs.';

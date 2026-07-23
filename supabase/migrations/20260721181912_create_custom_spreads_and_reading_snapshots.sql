-- User-owned reusable custom spreads and immutable Reading snapshots.

create table public.custom_spreads (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  description text,
  card_count integer not null,
  reversal_mode text not null,
  deck_mode text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint custom_spreads_id_user_key unique(id,user_id),
  constraint custom_spreads_name_check check(char_length(btrim(name)) between 1 and 30),
  constraint custom_spreads_description_check check(description is null or char_length(description)<=200),
  constraint custom_spreads_card_count_check check(card_count between 1 and 10),
  constraint custom_spreads_reversal_mode_check check(reversal_mode in ('disabled','standard','dual')),
  constraint custom_spreads_deck_mode_check check(deck_mode in ('full','major','minor'))
);

create table public.custom_spread_positions (
  id uuid primary key default gen_random_uuid(),
  spread_id uuid not null,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  position_index integer not null,
  title text not null,
  description text,
  normalized_x double precision not null,
  normalized_y double precision not null,
  orientation text not null default 'portrait',
  z_index integer not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint custom_spread_positions_spread_owner_fk
    foreign key(spread_id,user_id) references public.custom_spreads(id,user_id) on delete cascade,
  constraint custom_spread_positions_index_key unique(spread_id,position_index),
  constraint custom_spread_positions_coordinates_key unique(spread_id,normalized_x,normalized_y),
  constraint custom_spread_positions_index_check check(position_index between 1 and 10),
  constraint custom_spread_positions_title_check check(char_length(btrim(title)) between 1 and 30),
  constraint custom_spread_positions_description_check check(description is null or char_length(description)<=150),
  constraint custom_spread_positions_x_check check(normalized_x between 0 and 1),
  constraint custom_spread_positions_y_check check(normalized_y between 0 and 1),
  constraint custom_spread_positions_orientation_check check(orientation in ('portrait','landscape')),
  constraint custom_spread_positions_z_check check(z_index between 1 and 1000)
);

create index custom_spreads_user_updated_idx on public.custom_spreads(user_id,updated_at desc);
create index custom_spread_positions_user_spread_idx
  on public.custom_spread_positions(user_id,spread_id,position_index);

create trigger custom_spreads_set_updated_at before update on public.custom_spreads
for each row execute function public.set_updated_at();
create trigger custom_spread_positions_set_updated_at before update on public.custom_spread_positions
for each row execute function public.set_updated_at();

alter table public.custom_spreads enable row level security;
alter table public.custom_spread_positions enable row level security;

create policy custom_spreads_select_own on public.custom_spreads
for select to authenticated using((select auth.uid())=user_id);
create policy custom_spread_positions_select_own on public.custom_spread_positions
for select to authenticated using(
  (select auth.uid())=user_id
  and exists(
    select 1 from public.custom_spreads spread
    where spread.id=spread_id and spread.user_id=(select auth.uid())
  )
);

revoke all privileges on table public.custom_spreads from anon,authenticated;
revoke all privileges on table public.custom_spread_positions from anon,authenticated;
grant select on table public.custom_spreads to authenticated;
grant select on table public.custom_spread_positions to authenticated;

alter table public.readings
  add column custom_spread_id uuid,
  add column custom_spread_snapshot jsonb,
  add constraint readings_custom_spread_fk
    foreign key(custom_spread_id,user_id) references public.custom_spreads(id,user_id)
    on delete set null(custom_spread_id),
  add constraint readings_spread_source_check check(
    (spread_id is null or custom_spread_snapshot is null)
    and (custom_spread_id is null or custom_spread_snapshot is not null)
  ),
  add constraint readings_custom_snapshot_object_check check(
    custom_spread_snapshot is null or jsonb_typeof(custom_spread_snapshot)='object'
  );

create index readings_user_custom_spread_idx
  on public.readings(user_id,custom_spread_id) where custom_spread_id is not null;

comment on column public.readings.custom_spread_id is
  'Nullable source template. ON DELETE SET NULL keeps historical Readings independent.';
comment on column public.readings.custom_spread_snapshot is
  'Immutable custom-spread structure captured when the Reading is created.';

create function public.validate_custom_spread_snapshot(p_snapshot jsonb)
returns void language plpgsql immutable security invoker set search_path='' as $$
declare v_count integer;
begin
  if jsonb_typeof(p_snapshot)<>'object' then
    raise exception 'custom spread snapshot must be an object' using errcode='22023';
  end if;
  if nullif(btrim(p_snapshot->>'name'),'') is null
    or char_length(p_snapshot->>'name')>30
    or p_snapshot->>'reversal_mode' not in ('disabled','standard','dual')
    or p_snapshot->>'deck_mode' not in ('full','major','minor')
    or jsonb_typeof(p_snapshot->'positions')<>'array'
  then raise exception 'invalid custom spread snapshot' using errcode='22023'; end if;
  begin v_count:=(p_snapshot->>'card_count')::integer;
  exception when others then raise exception 'invalid custom spread card count' using errcode='22023'; end;
  if v_count<1 or v_count>10 or jsonb_array_length(p_snapshot->'positions')<>v_count
  then raise exception 'invalid custom spread position count' using errcode='22023'; end if;
  if exists(
    select 1 from jsonb_array_elements(p_snapshot->'positions') position where
      nullif(position->>'source_position_id','') is null
      or nullif(btrim(position->>'title'),'') is null
      or char_length(position->>'title')>30
      or char_length(coalesce(position->>'description',''))>150
      or position->>'orientation' not in ('portrait','landscape')
      or (position->>'position_index')::integer not between 1 and 10
      or (position->>'normalized_x')::double precision not between 0 and 1
      or (position->>'normalized_y')::double precision not between 0 and 1
      or (position->>'z_index')::integer not between 1 and 1000
  ) then raise exception 'invalid custom spread snapshot positions' using errcode='22023'; end if;
  if (select count(distinct (position->>'position_index')::integer)
      from jsonb_array_elements(p_snapshot->'positions') position)<>v_count
    or (select min((position->>'position_index')::integer)
        from jsonb_array_elements(p_snapshot->'positions') position)<>1
    or (select max((position->>'position_index')::integer)
        from jsonb_array_elements(p_snapshot->'positions') position)<>v_count
  then raise exception 'custom spread position order must be continuous' using errcode='22023'; end if;
end $$;

create function public.custom_spread_snapshot_is_valid(p_snapshot jsonb)
returns boolean language plpgsql immutable security invoker set search_path='' as $$
begin
  perform public.validate_custom_spread_snapshot(p_snapshot);
  return true;
exception when others then
  return false;
end $$;

alter table public.readings
  add constraint readings_custom_snapshot_valid_check check(
    custom_spread_snapshot is null
    or public.custom_spread_snapshot_is_valid(custom_spread_snapshot)
  );

create function public.protect_reading_custom_spread_snapshot()
returns trigger language plpgsql security invoker set search_path='' as $$
begin
  if old.custom_spread_snapshot is distinct from new.custom_spread_snapshot then
    raise exception 'custom spread snapshot is immutable' using errcode='22023';
  end if;
  if old.custom_spread_id is distinct from new.custom_spread_id
    and not (old.custom_spread_id is not null and new.custom_spread_id is null)
  then
    raise exception 'custom spread source is immutable' using errcode='22023';
  end if;
  return new;
end $$;

create trigger readings_protect_custom_spread_snapshot
before update of custom_spread_id,custom_spread_snapshot on public.readings
for each row execute function public.protect_reading_custom_spread_snapshot();

create function public.save_custom_spread(
  p_spread_id uuid,
  p_expected_updated_at timestamptz,
  p_name text,
  p_description text,
  p_card_count integer,
  p_reversal_mode text,
  p_deck_mode text,
  p_positions jsonb
) returns uuid language plpgsql security definer set search_path='' as $$
declare
  v_user uuid:=(select auth.uid());
  v_id uuid;
  v_current_updated_at timestamptz;
begin
  if v_user is null then raise exception 'authentication required' using errcode='42501'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_user::text,731204));
  if nullif(btrim(p_name),'') is null or char_length(btrim(p_name))>30
    or char_length(coalesce(p_description,''))>200
    or p_card_count not between 1 and 10
    or p_reversal_mode not in ('disabled','standard','dual')
    or p_deck_mode not in ('full','major','minor')
    or jsonb_typeof(p_positions)<>'array'
    or jsonb_array_length(p_positions)<>p_card_count
  then raise exception 'invalid custom spread' using errcode='22023'; end if;
  if exists(
    select 1 from jsonb_array_elements(p_positions) position where
      nullif(btrim(position->>'title'),'') is null
      or char_length(position->>'title')>30
      or char_length(coalesce(position->>'description',''))>150
      or position->>'orientation' not in ('portrait','landscape')
      or (position->>'position_index')::integer not between 1 and 10
      or (position->>'normalized_x')::double precision not between 0 and 1
      or (position->>'normalized_y')::double precision not between 0 and 1
      or (position->>'z_index')::integer not between 1 and 1000
  ) then raise exception 'invalid custom spread positions' using errcode='22023'; end if;
  if (select count(distinct (position->>'position_index')::integer)
      from jsonb_array_elements(p_positions) position)<>p_card_count
    or (select min((position->>'position_index')::integer)
        from jsonb_array_elements(p_positions) position)<>1
    or (select max((position->>'position_index')::integer)
        from jsonb_array_elements(p_positions) position)<>p_card_count
    or (select count(distinct ((position->>'normalized_x')::double precision,
                               (position->>'normalized_y')::double precision))
        from jsonb_array_elements(p_positions) position)<>p_card_count
  then raise exception 'invalid custom spread position structure' using errcode='22023'; end if;

  if p_spread_id is null then
    if (select count(*) from public.custom_spreads where user_id=v_user)>=10
    then raise exception 'custom spread limit reached' using errcode='P0001'; end if;
    insert into public.custom_spreads(user_id,name,description,card_count,reversal_mode,deck_mode)
    values(v_user,btrim(p_name),nullif(btrim(p_description),''),p_card_count,p_reversal_mode,p_deck_mode)
    returning id into v_id;
  else
    select updated_at into v_current_updated_at
    from public.custom_spreads where id=p_spread_id and user_id=v_user for update;
    if not found then raise exception 'custom spread not found' using errcode='P0002'; end if;
    if p_expected_updated_at is not null and v_current_updated_at<>p_expected_updated_at
    then raise exception 'custom spread changed' using errcode='40001'; end if;
    if exists(
      select 1 from jsonb_array_elements(p_positions) position
      where nullif(position->>'id','') is not null
        and not exists(
          select 1 from public.custom_spread_positions stored
          where stored.id=(position->>'id')::uuid
            and stored.spread_id=p_spread_id and stored.user_id=v_user
        )
    ) then raise exception 'position unavailable' using errcode='42501'; end if;
    v_id:=p_spread_id;
    update public.custom_spreads set
      name=btrim(p_name),description=nullif(btrim(p_description),''),card_count=p_card_count,
      reversal_mode=p_reversal_mode,deck_mode=p_deck_mode
    where id=v_id and user_id=v_user;
    delete from public.custom_spread_positions where spread_id=v_id and user_id=v_user;
  end if;

  insert into public.custom_spread_positions(
    id,spread_id,user_id,position_index,title,description,normalized_x,normalized_y,orientation,z_index
  )
  select
    coalesce(nullif(position->>'id','')::uuid,gen_random_uuid()),v_id,v_user,
    (position->>'position_index')::integer,btrim(position->>'title'),
    nullif(btrim(position->>'description'),''),(position->>'normalized_x')::double precision,
    (position->>'normalized_y')::double precision,position->>'orientation',
    (position->>'z_index')::integer
  from jsonb_array_elements(p_positions) position;
  return v_id;
end $$;

create function public.delete_custom_spread(
  p_spread_id uuid,
  p_expected_updated_at timestamptz default null
) returns void language plpgsql security definer set search_path='' as $$
declare v_user uuid:=(select auth.uid());v_updated_at timestamptz;
begin
  if v_user is null then raise exception 'authentication required' using errcode='42501'; end if;
  select updated_at into v_updated_at from public.custom_spreads
  where id=p_spread_id and user_id=v_user for update;
  if not found then raise exception 'custom spread not found' using errcode='P0002'; end if;
  if p_expected_updated_at is not null and v_updated_at<>p_expected_updated_at
  then raise exception 'custom spread changed' using errcode='40001'; end if;
  delete from public.custom_spreads where id=p_spread_id and user_id=v_user;
end $$;

drop function public.create_reading_with_cards(uuid,uuid,uuid,text,timestamptz,text,text,text,text,jsonb);
drop function public.update_reading_with_cards(uuid,uuid,uuid,uuid,text,timestamptz,text,text,text,text,jsonb);
drop function public.validate_reading_cards(jsonb,text,text);

create function public.validate_reading_cards(
  p_cards jsonb,p_status text,p_spread_id text,p_custom_spread_snapshot jsonb
) returns void language plpgsql immutable security invoker set search_path='' as $$
declare v_count integer;
begin
  if jsonb_typeof(p_cards)<>'array' then raise exception 'cards must be an array' using errcode='22023'; end if;
  v_count:=jsonb_array_length(p_cards);
  if v_count<1 or v_count>10 then raise exception 'cards must contain 1 to 10 positions' using errcode='22023'; end if;
  if exists(select 1 from jsonb_array_elements(p_cards) card where
    (card->>'position_order') is null or (card->>'position_order')::integer<1
    or card->>'orientation' not in ('upright','reversed')
    or coalesce(card->>'source','manual') not in ('drawn','manual')
    or (card->>'reversal_expression' is not null and card->>'reversal_expression' not in ('underexpressed','overexpressed'))
    or (card->>'orientation'='upright' and card->>'reversal_expression' is not null)
    or (coalesce(card->>'source','manual')='manual' and card->>'draw_session_id' is not null)
    or (coalesce(card->>'source','manual')='drawn' and card->>'draw_session_id' is null)
    or char_length(coalesce(card->>'interpretation',''))>250
  ) then raise exception 'invalid cards' using errcode='22023'; end if;
  if (select count(distinct (card->>'position_order')::integer) from jsonb_array_elements(p_cards) card)<>v_count
    or (select min((card->>'position_order')::integer) from jsonb_array_elements(p_cards) card)<>1
    or (select max((card->>'position_order')::integer) from jsonb_array_elements(p_cards) card)<>v_count
  then raise exception 'card order must be continuous' using errcode='22023'; end if;
  if p_status='completed' and exists(select 1 from jsonb_array_elements(p_cards) card where card->>'tarot_card_id' is null)
  then raise exception 'completed cards require tarot ids' using errcode='22023'; end if;

  if p_custom_spread_snapshot is not null then
    if p_spread_id is not null then raise exception 'custom and built-in spreads cannot be combined' using errcode='22023'; end if;
    perform public.validate_custom_spread_snapshot(p_custom_spread_snapshot);
    if (p_custom_spread_snapshot->>'card_count')::integer<>v_count
      or exists(
        select 1 from jsonb_array_elements(p_cards) card where
          card->>'spread_position_id'<>(
            select position->>'source_position_id'
            from jsonb_array_elements(p_custom_spread_snapshot->'positions') position
            where (position->>'position_index')::integer=(card->>'position_order')::integer
          )
      )
    then raise exception 'invalid custom spread cards' using errcode='22023'; end if;
  elsif p_spread_id is null then
    if exists(select 1 from jsonb_array_elements(p_cards) card where card->>'spread_position_id' is not null)
    then raise exception 'legacy readings cannot contain spread positions' using errcode='22023'; end if;
  elsif p_spread_id='single-card' then
    if v_count<>1 or p_cards->0->>'spread_position_id'<>'single-card.reflection' then raise exception 'invalid single-card spread' using errcode='22023'; end if;
  elsif p_spread_id='three-cards' then
    if v_count<>3 or exists(select 1 from jsonb_array_elements(p_cards) card where card->>'spread_position_id'<>(array['three-cards.past','three-cards.present','three-cards.future'])[(card->>'position_order')::integer]) then raise exception 'invalid three-card spread' using errcode='22023'; end if;
  elsif p_spread_id='situation' then
    if v_count<>3 or exists(select 1 from jsonb_array_elements(p_cards) card where card->>'spread_position_id'<>(array['situation.situation','situation.challenge','situation.advice'])[(card->>'position_order')::integer]) then raise exception 'invalid situation spread' using errcode='22023'; end if;
  elsif p_spread_id='open' then
    if exists(select 1 from jsonb_array_elements(p_cards) card where card->>'spread_position_id'<>'open.card.'||(card->>'position_order')) then raise exception 'invalid open spread' using errcode='22023'; end if;
  else raise exception 'unknown spread' using errcode='22023';
  end if;
end $$;

create function public.create_reading_with_cards(
  p_topic_id uuid,p_question_template_id uuid,p_question_tag_id uuid,p_temporary_question text,
  p_reading_at timestamptz,p_reading_timezone text,p_interpretation text,p_status text,
  p_spread_id text,p_custom_spread_id uuid,p_custom_spread_snapshot jsonb,p_cards jsonb
) returns uuid language plpgsql security invoker set search_path=pg_catalog,public,auth as $$
declare v_user uuid:=auth.uid();v_id uuid;v_question text;
begin
  if v_user is null then raise exception 'authentication required' using errcode='42501'; end if;
  if not exists(select 1 from public.topics where id=p_topic_id and user_id=v_user and archived_at is null) then raise exception 'topic unavailable' using errcode='42501'; end if;
  if p_question_tag_id is not null and not exists(select 1 from public.question_tags where id=p_question_tag_id and topic_id=p_topic_id and user_id=v_user) then raise exception 'question tag unavailable' using errcode='42501'; end if;
  if p_question_template_id is not null then select question_text into v_question from public.question_templates where id=p_question_template_id and topic_id=p_topic_id and user_id=v_user; if v_question is null then raise exception 'template unavailable' using errcode='42501'; end if; else v_question:=nullif(btrim(p_temporary_question),''); end if;
  if p_status not in ('draft','completed') or (p_status='completed' and v_question is null) then raise exception 'invalid reading' using errcode='22023'; end if;
  if (p_custom_spread_id is null)<>(p_custom_spread_snapshot is null)
    or (p_custom_spread_id is not null and not exists(select 1 from public.custom_spreads where id=p_custom_spread_id and user_id=v_user))
    or (p_custom_spread_id is not null and p_custom_spread_snapshot->>'source_spread_id'<>p_custom_spread_id::text)
  then raise exception 'custom spread unavailable' using errcode='42501'; end if;
  perform public.validate_reading_cards(p_cards,p_status,p_spread_id,p_custom_spread_snapshot);
  insert into public.readings(user_id,topic_id,question_template_id,question_tag_id,question_text_snapshot,reading_at,reading_timezone,interpretation,status,spread_id,custom_spread_id,custom_spread_snapshot)
  values(v_user,p_topic_id,p_question_template_id,p_question_tag_id,v_question,p_reading_at,p_reading_timezone,p_interpretation,p_status,p_spread_id,p_custom_spread_id,p_custom_spread_snapshot) returning id into v_id;
  insert into public.reading_cards(user_id,reading_id,tarot_card_id,position_order,position_name,orientation,source,draw_session_id,reversal_expression,spread_position_id,interpretation)
  select v_user,v_id,(card->>'tarot_card_id')::smallint,(card->>'position_order')::integer,nullif(btrim(card->>'position_name'),''),card->>'orientation',coalesce(card->>'source','manual'),(card->>'draw_session_id')::uuid,card->>'reversal_expression',card->>'spread_position_id',nullif(btrim(card->>'interpretation'),'') from jsonb_array_elements(p_cards) card;
  return v_id;
end $$;

create function public.update_reading_with_cards(
  p_reading_id uuid,p_topic_id uuid,p_question_template_id uuid,p_question_tag_id uuid,
  p_temporary_question text,p_reading_at timestamptz,p_reading_timezone text,p_interpretation text,
  p_status text,p_spread_id text,p_custom_spread_id uuid,p_custom_spread_snapshot jsonb,p_cards jsonb
) returns uuid language plpgsql security invoker set search_path=pg_catalog,public,auth as $$
declare
  v_user uuid:=auth.uid();v_question text;
  v_existing_custom_id uuid;v_existing_snapshot jsonb;
begin
  if v_user is null then raise exception 'authentication required' using errcode='42501'; end if;
  select custom_spread_id,custom_spread_snapshot into v_existing_custom_id,v_existing_snapshot
  from public.readings where id=p_reading_id and user_id=v_user for update;
  if not found then raise exception 'reading unavailable' using errcode='42501'; end if;
  if not exists(select 1 from public.topics where id=p_topic_id and user_id=v_user and archived_at is null) then raise exception 'topic unavailable' using errcode='42501'; end if;
  if p_question_tag_id is not null and not exists(select 1 from public.question_tags where id=p_question_tag_id and topic_id=p_topic_id and user_id=v_user) then raise exception 'question tag unavailable' using errcode='42501'; end if;
  if p_question_template_id is not null then select question_text into v_question from public.question_templates where id=p_question_template_id and topic_id=p_topic_id and user_id=v_user; if v_question is null then raise exception 'template unavailable' using errcode='42501'; end if; else v_question:=nullif(btrim(p_temporary_question),''); end if;
  if v_existing_snapshot is not null then
    p_custom_spread_id:=v_existing_custom_id;p_custom_spread_snapshot:=v_existing_snapshot;p_spread_id:=null;
  elsif (p_custom_spread_id is null)<>(p_custom_spread_snapshot is null)
    or (p_custom_spread_id is not null and not exists(select 1 from public.custom_spreads where id=p_custom_spread_id and user_id=v_user))
  then raise exception 'custom spread unavailable' using errcode='42501'; end if;
  perform public.validate_reading_cards(p_cards,p_status,p_spread_id,p_custom_spread_snapshot);
  update public.readings set topic_id=p_topic_id,question_template_id=p_question_template_id,
    question_tag_id=p_question_tag_id,question_text_snapshot=v_question,reading_at=p_reading_at,
    reading_timezone=p_reading_timezone,interpretation=p_interpretation,status=p_status,
    spread_id=p_spread_id,custom_spread_id=p_custom_spread_id,
    custom_spread_snapshot=p_custom_spread_snapshot
  where id=p_reading_id and user_id=v_user;
  delete from public.reading_cards where reading_id=p_reading_id and user_id=v_user;
  insert into public.reading_cards(user_id,reading_id,tarot_card_id,position_order,position_name,orientation,source,draw_session_id,reversal_expression,spread_position_id,interpretation)
  select v_user,p_reading_id,(card->>'tarot_card_id')::smallint,(card->>'position_order')::integer,nullif(btrim(card->>'position_name'),''),card->>'orientation',coalesce(card->>'source','manual'),(card->>'draw_session_id')::uuid,card->>'reversal_expression',card->>'spread_position_id',nullif(btrim(card->>'interpretation'),'') from jsonb_array_elements(p_cards) card;
  return p_reading_id;
end $$;

-- Preserve the previous RPC signatures for already-installed clients while routing every
-- write through the current validation and transaction path.
create function public.validate_reading_cards(p_cards jsonb,p_status text,p_spread_id text)
returns void language sql immutable security invoker set search_path='' as $$
  select public.validate_reading_cards(p_cards,p_status,p_spread_id,null::jsonb)
$$;

create function public.create_reading_with_cards(
  p_topic_id uuid,p_question_template_id uuid,p_question_tag_id uuid,p_temporary_question text,
  p_reading_at timestamptz,p_reading_timezone text,p_interpretation text,p_status text,
  p_spread_id text,p_cards jsonb
) returns uuid language sql security invoker set search_path='' as $$
  select public.create_reading_with_cards(
    p_topic_id,p_question_template_id,p_question_tag_id,p_temporary_question,p_reading_at,
    p_reading_timezone,p_interpretation,p_status,p_spread_id,null::uuid,null::jsonb,p_cards
  )
$$;

create function public.update_reading_with_cards(
  p_reading_id uuid,p_topic_id uuid,p_question_template_id uuid,p_question_tag_id uuid,
  p_temporary_question text,p_reading_at timestamptz,p_reading_timezone text,p_interpretation text,
  p_status text,p_spread_id text,p_cards jsonb
) returns uuid language sql security invoker set search_path='' as $$
  select public.update_reading_with_cards(
    p_reading_id,p_topic_id,p_question_template_id,p_question_tag_id,p_temporary_question,
    p_reading_at,p_reading_timezone,p_interpretation,p_status,p_spread_id,
    null::uuid,null::jsonb,p_cards
  )
$$;

revoke all on function public.validate_custom_spread_snapshot(jsonb) from public,anon,authenticated;
revoke all on function public.custom_spread_snapshot_is_valid(jsonb) from public,anon,authenticated;
revoke all on function public.protect_reading_custom_spread_snapshot() from public,anon,authenticated;
revoke all on function public.save_custom_spread(uuid,timestamptz,text,text,integer,text,text,jsonb) from public,anon,authenticated;
revoke all on function public.delete_custom_spread(uuid,timestamptz) from public,anon,authenticated;
revoke all on function public.validate_reading_cards(jsonb,text,text,jsonb) from public,anon,authenticated;
revoke all on function public.create_reading_with_cards(uuid,uuid,uuid,text,timestamptz,text,text,text,text,uuid,jsonb,jsonb) from public,anon,authenticated;
revoke all on function public.update_reading_with_cards(uuid,uuid,uuid,uuid,text,timestamptz,text,text,text,text,uuid,jsonb,jsonb) from public,anon,authenticated;
revoke all on function public.validate_reading_cards(jsonb,text,text) from public,anon,authenticated;
revoke all on function public.create_reading_with_cards(uuid,uuid,uuid,text,timestamptz,text,text,text,text,jsonb) from public,anon,authenticated;
revoke all on function public.update_reading_with_cards(uuid,uuid,uuid,uuid,text,timestamptz,text,text,text,text,jsonb) from public,anon,authenticated;

grant execute on function public.validate_custom_spread_snapshot(jsonb) to authenticated;
grant execute on function public.custom_spread_snapshot_is_valid(jsonb) to authenticated;
grant execute on function public.save_custom_spread(uuid,timestamptz,text,text,integer,text,text,jsonb) to authenticated;
grant execute on function public.delete_custom_spread(uuid,timestamptz) to authenticated;
grant execute on function public.validate_reading_cards(jsonb,text,text,jsonb) to authenticated;
grant execute on function public.create_reading_with_cards(uuid,uuid,uuid,text,timestamptz,text,text,text,text,uuid,jsonb,jsonb) to authenticated;
grant execute on function public.update_reading_with_cards(uuid,uuid,uuid,uuid,text,timestamptz,text,text,text,text,uuid,jsonb,jsonb) to authenticated;
grant execute on function public.validate_reading_cards(jsonb,text,text) to authenticated;
grant execute on function public.create_reading_with_cards(uuid,uuid,uuid,text,timestamptz,text,text,text,text,jsonb) to authenticated;
grant execute on function public.update_reading_with_cards(uuid,uuid,uuid,uuid,text,timestamptz,text,text,text,text,jsonb) to authenticated;

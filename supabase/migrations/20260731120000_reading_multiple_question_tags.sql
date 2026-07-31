-- Allow one Reading to carry multiple Topic-scoped question tags while preserving
-- the legacy readings.question_tag_id projection for older installed clients.

alter table public.readings
  add constraint readings_id_topic_user_key unique (id, topic_id, user_id);

alter table public.readings
  alter constraint readings_question_tag_topic_user_fkey
  deferrable initially deferred;

create table public.reading_question_tags (
  reading_id uuid not null,
  question_tag_id uuid not null,
  topic_id uuid not null,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  tag_order integer not null,
  created_at timestamptz not null default now(),
  primary key (reading_id, question_tag_id),
  constraint reading_question_tags_order_check check (tag_order >= 1),
  constraint reading_question_tags_reading_order_key unique (reading_id, tag_order),
  constraint reading_question_tags_reading_owner_fkey
    foreign key (reading_id, topic_id, user_id)
    references public.readings(id, topic_id, user_id)
    on delete cascade
    deferrable initially deferred,
  constraint reading_question_tags_tag_owner_fkey
    foreign key (question_tag_id, topic_id, user_id)
    references public.question_tags(id, topic_id, user_id)
    on delete cascade
    deferrable initially deferred
);

create index reading_question_tags_user_topic_tag_reading_idx
  on public.reading_question_tags(user_id, topic_id, question_tag_id, reading_id);

create index reading_question_tags_user_reading_idx
  on public.reading_question_tags(user_id, reading_id);

alter table public.reading_question_tags enable row level security;

create policy reading_question_tags_select_own on public.reading_question_tags
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy reading_question_tags_insert_own on public.reading_question_tags
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy reading_question_tags_delete_own on public.reading_question_tags
  for delete to authenticated
  using ((select auth.uid()) = user_id);

grant select, insert, delete on public.reading_question_tags to authenticated;
revoke all on public.reading_question_tags from anon;

insert into public.reading_question_tags(reading_id, question_tag_id, topic_id, user_id, tag_order)
select id, question_tag_id, topic_id, user_id, 1
from public.readings
where question_tag_id is not null and topic_id is not null
on conflict (reading_id, question_tag_id) do nothing;

-- Older installed clients still write readings.question_tag_id through the legacy
-- RPCs. Keep that projection and the new association table synchronized without
-- collapsing a multi-tag set when its current primary tag is deleted.
create function public.sync_legacy_reading_question_tag()
returns trigger
language plpgsql
security invoker
set search_path = pg_catalog, public
as $$
declare
  v_next_tag_id uuid;
begin
  if current_setting('app.multi_tag_write', true) = 'on' then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.question_tag_id is not null then
      insert into public.reading_question_tags(reading_id, question_tag_id, topic_id, user_id, tag_order)
      values (new.id, new.question_tag_id, new.topic_id, new.user_id, 1)
      on conflict (reading_id, question_tag_id) do nothing;
    end if;
    return new;
  end if;

  if new.question_tag_id is not distinct from old.question_tag_id
     and new.topic_id is not distinct from old.topic_id then
    return new;
  end if;

  if new.question_tag_id is null
     and old.question_tag_id is not null
     and not exists (
       select 1 from public.question_tags where id = old.question_tag_id
     ) then
    select association.question_tag_id
    into v_next_tag_id
    from public.reading_question_tags association
    join public.question_tags tag
      on tag.id = association.question_tag_id
     and tag.topic_id = association.topic_id
     and tag.user_id = association.user_id
    where association.reading_id = new.id
      and association.question_tag_id <> old.question_tag_id
    order by association.tag_order, association.question_tag_id
    limit 1;

    if v_next_tag_id is not null then
      perform set_config('app.multi_tag_write', 'on', true);
      update public.readings
      set question_tag_id = v_next_tag_id
      where id = new.id and user_id = new.user_id;
      perform set_config('app.multi_tag_write', 'off', true);
    end if;
    return new;
  end if;

  delete from public.reading_question_tags
  where reading_id = new.id and user_id = new.user_id;

  if new.question_tag_id is not null then
    insert into public.reading_question_tags(reading_id, question_tag_id, topic_id, user_id, tag_order)
    values (new.id, new.question_tag_id, new.topic_id, new.user_id, 1)
    on conflict (reading_id, question_tag_id) do nothing;
  end if;

  return new;
end;
$$;

create trigger readings_sync_legacy_question_tag_insert
after insert on public.readings
for each row execute function public.sync_legacy_reading_question_tag();

create trigger readings_sync_legacy_question_tag_update
after update of question_tag_id, topic_id on public.readings
for each row execute function public.sync_legacy_reading_question_tag();

revoke all on function public.sync_legacy_reading_question_tag() from public, anon, authenticated;

create function public.create_reading_with_cards_multi_tag(
  p_topic_id uuid,
  p_question_template_id uuid,
  p_question_tag_ids uuid[],
  p_temporary_question text,
  p_reading_at timestamptz,
  p_reading_timezone text,
  p_interpretation text,
  p_status text,
  p_spread_id text,
  p_custom_spread_id uuid,
  p_custom_spread_snapshot jsonb,
  p_cards jsonb
) returns uuid
language plpgsql
security invoker
set search_path = pg_catalog, public, auth
as $$
declare
  v_user uuid := auth.uid();
  v_reading_id uuid;
  v_tag_ids uuid[];
  v_primary_tag_id uuid;
begin
  if v_user is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;

  select coalesce(array_agg(tag_id order by first_ordinal), '{}'::uuid[])
  into v_tag_ids
  from (
    select tag_id, min(ordinality) as first_ordinal
    from unnest(coalesce(p_question_tag_ids, '{}'::uuid[])) with ordinality as requested(tag_id, ordinality)
    where tag_id is not null
    group by tag_id
  ) deduplicated;

  if exists (
    select 1
    from unnest(v_tag_ids) requested(tag_id)
    where not exists (
      select 1
      from public.question_tags tag
      where tag.id = requested.tag_id
        and tag.topic_id = p_topic_id
        and tag.user_id = v_user
    )
  ) then
    raise exception 'question tag unavailable' using errcode = '42501';
  end if;

  v_primary_tag_id := v_tag_ids[1];
  perform set_config('app.multi_tag_write', 'on', true);
  v_reading_id := public.create_reading_with_cards(
    p_topic_id,
    p_question_template_id,
    v_primary_tag_id,
    p_temporary_question,
    p_reading_at,
    p_reading_timezone,
    p_interpretation,
    p_status,
    p_spread_id,
    p_custom_spread_id,
    p_custom_spread_snapshot,
    p_cards
  );
  perform set_config('app.multi_tag_write', 'off', true);

  insert into public.reading_question_tags(
    reading_id, question_tag_id, topic_id, user_id, tag_order
  )
  select v_reading_id, requested.tag_id, p_topic_id, v_user, requested.ordinality::integer
  from unnest(v_tag_ids) with ordinality as requested(tag_id, ordinality);

  return v_reading_id;
end;
$$;

create function public.update_reading_with_cards_multi_tag(
  p_reading_id uuid,
  p_topic_id uuid,
  p_question_template_id uuid,
  p_question_tag_ids uuid[],
  p_temporary_question text,
  p_reading_at timestamptz,
  p_reading_timezone text,
  p_interpretation text,
  p_status text,
  p_spread_id text,
  p_custom_spread_id uuid,
  p_custom_spread_snapshot jsonb,
  p_cards jsonb
) returns uuid
language plpgsql
security invoker
set search_path = pg_catalog, public, auth
as $$
declare
  v_user uuid := auth.uid();
  v_tag_ids uuid[];
  v_primary_tag_id uuid;
begin
  if v_user is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;

  if not exists (
    select 1 from public.readings
    where id = p_reading_id and user_id = v_user
    for update
  ) then
    raise exception 'reading unavailable' using errcode = '42501';
  end if;

  select coalesce(array_agg(tag_id order by first_ordinal), '{}'::uuid[])
  into v_tag_ids
  from (
    select tag_id, min(ordinality) as first_ordinal
    from unnest(coalesce(p_question_tag_ids, '{}'::uuid[])) with ordinality as requested(tag_id, ordinality)
    where tag_id is not null
    group by tag_id
  ) deduplicated;

  if exists (
    select 1
    from unnest(v_tag_ids) requested(tag_id)
    where not exists (
      select 1
      from public.question_tags tag
      where tag.id = requested.tag_id
        and tag.topic_id = p_topic_id
        and tag.user_id = v_user
    )
  ) then
    raise exception 'question tag unavailable' using errcode = '42501';
  end if;

  delete from public.reading_question_tags
  where reading_id = p_reading_id and user_id = v_user;

  v_primary_tag_id := v_tag_ids[1];
  perform set_config('app.multi_tag_write', 'on', true);
  perform public.update_reading_with_cards(
    p_reading_id,
    p_topic_id,
    p_question_template_id,
    v_primary_tag_id,
    p_temporary_question,
    p_reading_at,
    p_reading_timezone,
    p_interpretation,
    p_status,
    p_spread_id,
    p_custom_spread_id,
    p_custom_spread_snapshot,
    p_cards
  );
  perform set_config('app.multi_tag_write', 'off', true);

  insert into public.reading_question_tags(
    reading_id, question_tag_id, topic_id, user_id, tag_order
  )
  select p_reading_id, requested.tag_id, p_topic_id, v_user, requested.ordinality::integer
  from unnest(v_tag_ids) with ordinality as requested(tag_id, ordinality);

  return p_reading_id;
end;
$$;

create function public.add_question_tags_to_readings(
  p_topic_id uuid,
  p_question_tag_ids uuid[],
  p_reading_ids uuid[]
) returns setof uuid
language plpgsql
security invoker
set search_path = pg_catalog, public, auth
as $$
declare
  v_user uuid := auth.uid();
  v_tag_ids uuid[];
  v_reading_ids uuid[];
begin
  if v_user is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;

  select coalesce(array_agg(tag_id order by first_ordinal), '{}'::uuid[])
  into v_tag_ids
  from (
    select tag_id, min(ordinality) as first_ordinal
    from unnest(coalesce(p_question_tag_ids, '{}'::uuid[]))
      with ordinality as requested(tag_id, ordinality)
    where tag_id is not null
    group by tag_id
  ) deduplicated;

  select coalesce(array_agg(distinct reading_id), '{}'::uuid[])
  into v_reading_ids
  from unnest(coalesce(p_reading_ids, '{}'::uuid[])) requested(reading_id)
  where reading_id is not null;

  if cardinality(v_tag_ids) = 0 or cardinality(v_reading_ids) = 0 then
    raise exception 'tags and readings are required' using errcode = '22023';
  end if;

  if (select count(*) from public.question_tags
      where id = any(v_tag_ids) and topic_id = p_topic_id and user_id = v_user)
      <> cardinality(v_tag_ids) then
    raise exception 'question tag unavailable' using errcode = '42501';
  end if;

  if (select count(*) from public.readings
      where id = any(v_reading_ids) and topic_id = p_topic_id and user_id = v_user)
      <> cardinality(v_reading_ids) then
    raise exception 'reading unavailable' using errcode = '42501';
  end if;

  -- Serialize append operations per Reading so concurrent clients cannot assign
  -- the same next tag_order value.
  perform 1
  from public.readings
  where id = any(v_reading_ids) and user_id = v_user
  order by id
  for update;

  insert into public.reading_question_tags(
    reading_id, question_tag_id, topic_id, user_id, tag_order
  )
  select
    requested_reading.reading_id,
    requested_tag.tag_id,
    p_topic_id,
    v_user,
    existing_order.maximum + row_number() over (
      partition by requested_reading.reading_id
      order by requested_tag.ordinality
    )::integer
  from unnest(v_reading_ids) as requested_reading(reading_id)
  cross join unnest(v_tag_ids) with ordinality as requested_tag(tag_id, ordinality)
  cross join lateral (
    select coalesce(max(association.tag_order), 0) as maximum
    from public.reading_question_tags association
    where association.reading_id = requested_reading.reading_id
  ) existing_order
  where not exists (
    select 1
    from public.reading_question_tags association
    where association.reading_id = requested_reading.reading_id
      and association.question_tag_id = requested_tag.tag_id
  )
  on conflict (reading_id, question_tag_id) do nothing;

  perform set_config('app.multi_tag_write', 'on', true);
  update public.readings
  set question_tag_id = v_tag_ids[1], updated_at = now()
  where id = any(v_reading_ids)
    and user_id = v_user
    and question_tag_id is null;
  perform set_config('app.multi_tag_write', 'off', true);

  return query select unnest(v_reading_ids);
end;
$$;

revoke all on function public.create_reading_with_cards_multi_tag(uuid,uuid,uuid[],text,timestamptz,text,text,text,text,uuid,jsonb,jsonb) from public, anon;
revoke all on function public.update_reading_with_cards_multi_tag(uuid,uuid,uuid,uuid[],text,timestamptz,text,text,text,text,uuid,jsonb,jsonb) from public, anon;
revoke all on function public.add_question_tags_to_readings(uuid,uuid[],uuid[]) from public, anon;

grant execute on function public.create_reading_with_cards_multi_tag(uuid,uuid,uuid[],text,timestamptz,text,text,text,text,uuid,jsonb,jsonb) to authenticated;
grant execute on function public.update_reading_with_cards_multi_tag(uuid,uuid,uuid,uuid[],text,timestamptz,text,text,text,text,uuid,jsonb,jsonb) to authenticated;
grant execute on function public.add_question_tags_to_readings(uuid,uuid[],uuid[]) to authenticated;

comment on table public.reading_question_tags is
  'Topic-scoped many-to-many associations between user-owned Readings and question tags.';
comment on column public.readings.question_tag_id is
  'Legacy single-tag compatibility projection. reading_question_tags is the source of truth.';

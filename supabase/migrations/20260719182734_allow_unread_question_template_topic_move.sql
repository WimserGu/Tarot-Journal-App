begin;

create or replace function public.update_question_template(
  p_template_id uuid,
  p_topic_id uuid,
  p_question_text text,
  p_frequency text,
  p_is_active boolean,
  p_is_pinned boolean,
  p_position_names text[]
)
returns uuid
language plpgsql
security invoker
set search_path = pg_catalog, public, auth
as $$
declare
  v_user uuid := auth.uid();
  v_source_topic_id uuid;
  v_destination_order integer;
begin
  if v_user is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;

  select topic_id
    into v_source_topic_id
  from public.question_templates
  where id = p_template_id
    and user_id = v_user
  for update;

  if v_source_topic_id is null then
    raise exception 'template unavailable' using errcode = '42501';
  end if;

  if not exists (
    select 1
    from public.topics
    where id = p_topic_id
      and user_id = v_user
      and archived_at is null
  ) then
    raise exception 'topic unavailable' using errcode = '42501';
  end if;

  if nullif(btrim(p_question_text), '') is null
    or p_frequency not in ('as_needed', 'daily', 'weekly')
    or p_position_names is null
    or exists (
      select 1
      from unnest(p_position_names) as position_name
      where nullif(btrim(position_name), '') is null
        or char_length(position_name) > 120
    )
  then
    raise exception 'invalid template' using errcode = '22023';
  end if;

  if v_source_topic_id <> p_topic_id then
    if exists (
      select 1
      from public.readings
      where question_template_id = p_template_id
        and user_id = v_user
    ) then
      raise exception 'question template with readings cannot change topic'
        using errcode = 'P0001';
    end if;

    -- Match the topic-scoped locks used by create/delete operations. Acquiring
    -- both in UUID text order prevents opposing moves from deadlocking.
    perform pg_advisory_xact_lock(
      hashtextextended(least(v_source_topic_id::text, p_topic_id::text), 15)
    );
    perform pg_advisory_xact_lock(
      hashtextextended(greatest(v_source_topic_id::text, p_topic_id::text), 15)
    );

    select coalesce(max(display_order), 0) + 1
      into v_destination_order
    from public.question_templates
    where topic_id = p_topic_id
      and user_id = v_user;

    set constraints question_templates_topic_display_order_key deferred;

    update public.question_templates
    set topic_id = p_topic_id,
        display_order = v_destination_order,
        question_text = btrim(p_question_text),
        frequency = p_frequency,
        is_active = p_is_active,
        is_pinned = p_is_pinned
    where id = p_template_id
      and user_id = v_user;

    with ranked as (
      select
        id,
        row_number() over (order by display_order, id)::integer as value
      from public.question_templates
      where topic_id = v_source_topic_id
        and user_id = v_user
    )
    update public.question_templates as template
    set display_order = ranked.value
    from ranked
    where template.id = ranked.id;
  else
    update public.question_templates
    set question_text = btrim(p_question_text),
        frequency = p_frequency,
        is_active = p_is_active,
        is_pinned = p_is_pinned
    where id = p_template_id
      and user_id = v_user;
  end if;

  delete from public.question_template_positions
  where question_template_id = p_template_id
    and user_id = v_user;

  insert into public.question_template_positions (
    user_id,
    question_template_id,
    position_order,
    position_name
  )
  select
    v_user,
    p_template_id,
    ordinality,
    btrim(name)
  from unnest(p_position_names) with ordinality as position(name, ordinality);

  return p_template_id;
end;
$$;

revoke all on function public.update_question_template(
  uuid,
  uuid,
  text,
  text,
  boolean,
  boolean,
  text[]
) from public, anon;

grant execute on function public.update_question_template(
  uuid,
  uuid,
  text,
  text,
  boolean,
  boolean,
  text[]
) to authenticated;

commit;

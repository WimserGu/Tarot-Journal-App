begin;

alter table public.question_templates
add column draw_mode text not null default 'single-card';

alter table public.question_templates
add constraint question_templates_draw_mode_check
check (draw_mode in ('free-table', 'single-card', 'three-cards'));

comment on column public.question_templates.draw_mode is
  'Existing draw mode used when starting this fixed question.';

create function public.create_question_template(
  p_topic_id uuid,
  p_question_text text,
  p_frequency text,
  p_is_active boolean,
  p_is_pinned boolean,
  p_position_names text[],
  p_draw_mode text
)
returns uuid
language plpgsql
security invoker
set search_path = pg_catalog, public, auth
as $$
declare
  v_template_id uuid;
begin
  if p_draw_mode is null
    or p_draw_mode not in ('free-table', 'single-card', 'three-cards')
  then
    raise exception 'invalid draw mode' using errcode = '22023';
  end if;

  v_template_id := public.create_question_template(
    p_topic_id,
    p_question_text,
    p_frequency,
    p_is_active,
    p_is_pinned,
    p_position_names
  );

  update public.question_templates
  set draw_mode = p_draw_mode
  where id = v_template_id
    and user_id = auth.uid();

  return v_template_id;
end;
$$;

create function public.update_question_template(
  p_template_id uuid,
  p_topic_id uuid,
  p_question_text text,
  p_frequency text,
  p_is_active boolean,
  p_is_pinned boolean,
  p_position_names text[],
  p_draw_mode text
)
returns uuid
language plpgsql
security invoker
set search_path = pg_catalog, public, auth
as $$
declare
  v_template_id uuid;
begin
  if p_draw_mode is null
    or p_draw_mode not in ('free-table', 'single-card', 'three-cards')
  then
    raise exception 'invalid draw mode' using errcode = '22023';
  end if;

  v_template_id := public.update_question_template(
    p_template_id,
    p_topic_id,
    p_question_text,
    p_frequency,
    p_is_active,
    p_is_pinned,
    p_position_names
  );

  update public.question_templates
  set draw_mode = p_draw_mode
  where id = v_template_id
    and user_id = auth.uid();

  return v_template_id;
end;
$$;

revoke all on function public.create_question_template(
  uuid,
  text,
  text,
  boolean,
  boolean,
  text[],
  text
) from public, anon;

revoke all on function public.update_question_template(
  uuid,
  uuid,
  text,
  text,
  boolean,
  boolean,
  text[],
  text
) from public, anon;

grant execute on function public.create_question_template(
  uuid,
  text,
  text,
  boolean,
  boolean,
  text[],
  text
) to authenticated;

grant execute on function public.update_question_template(
  uuid,
  uuid,
  text,
  text,
  boolean,
  boolean,
  text[],
  text
) to authenticated;

commit;

-- Preserve the approved transactional implementations as non-callable core
-- functions, then restore the public RPC names with response adapters that
-- return complete persisted card rows.

alter function public.persist_draw_session_draft(uuid,bigint,text,jsonb,jsonb)
  rename to persist_draw_session_draft_core;
alter function public.finalize_draw_session(uuid,bigint,uuid,text,jsonb,jsonb)
  rename to finalize_draw_session_core;

revoke all on function public.persist_draw_session_draft_core(uuid,bigint,text,jsonb,jsonb)
  from public, anon, authenticated;
revoke all on function public.finalize_draw_session_core(uuid,bigint,uuid,text,jsonb,jsonb)
  from public, anon, authenticated;

comment on function public.persist_draw_session_draft_core(uuid,bigint,text,jsonb,jsonb) is
  'Internal transactional implementation. Not part of the Data API contract.';
comment on function public.finalize_draw_session_core(uuid,bigint,uuid,text,jsonb,jsonb) is
  'Internal transactional implementation. Not part of the Data API contract.';

create function public.draw_session_card_response(p_draw_session_id uuid)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', card.id,
        'user_id', card.user_id,
        'draw_session_id', card.draw_session_id,
        'tarot_card_id', card.tarot_card_id,
        'position_index', card.position_index,
        'spread_position_id', card.spread_position_id,
        'position_snapshot', card.position_snapshot,
        'orientation', card.orientation,
        'reversal_expression', card.reversal_expression,
        'source', card.source,
        'created_at', card.created_at,
        'updated_at', card.updated_at
      ) order by card.position_index
    ),
    '[]'::jsonb
  )
  from public.draw_session_cards as card
  where card.draw_session_id = p_draw_session_id
$$;

revoke all on function public.draw_session_card_response(uuid)
  from public, anon, authenticated;

comment on function public.draw_session_card_response(uuid) is
  'Internal RPC response adapter returning complete persisted DrawSession card rows.';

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
  v_result jsonb;
  v_session_id uuid;
begin
  if v_user_id is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;

  v_result := public.persist_draw_session_draft_core(
    p_draw_session_id,
    p_expected_version,
    p_spread_id,
    p_configuration,
    p_cards
  );
  v_session_id := (v_result->'session'->>'id')::uuid;

  return jsonb_set(
    v_result,
    '{cards}',
    public.draw_session_card_response(v_session_id),
    false
  );
end
$$;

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
  v_result jsonb;
  v_session_id uuid;
begin
  if v_user_id is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;

  v_result := public.finalize_draw_session_core(
    p_draw_session_id,
    p_expected_version,
    p_linked_reading_id,
    p_spread_id,
    p_configuration,
    p_cards
  );
  v_session_id := (v_result->'session'->>'id')::uuid;

  return jsonb_set(
    v_result,
    '{cards}',
    public.draw_session_card_response(v_session_id),
    false
  );
end
$$;

comment on function public.persist_draw_session_draft(uuid,bigint,text,jsonb,jsonb) is
  'Atomically persists a draft and returns complete persisted card rows. Version and canonical retry comparison are internal and never user-visible.';
comment on function public.finalize_draw_session(uuid,bigint,uuid,text,jsonb,jsonb) is
  'Atomically finalizes a DrawSession and returns complete persisted card rows. Version and canonical retry comparison are internal and never user-visible.';

revoke all on function public.persist_draw_session_draft(uuid,bigint,text,jsonb,jsonb)
  from public, anon, authenticated;
revoke all on function public.finalize_draw_session(uuid,bigint,uuid,text,jsonb,jsonb)
  from public, anon, authenticated;

grant execute on function public.persist_draw_session_draft(uuid,bigint,text,jsonb,jsonb)
  to authenticated;
grant execute on function public.finalize_draw_session(uuid,bigint,uuid,text,jsonb,jsonb)
  to authenticated;

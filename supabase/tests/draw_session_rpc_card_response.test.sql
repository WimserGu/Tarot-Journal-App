begin;

create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(6);

insert into auth.users (id, email)
values (
  '50000000-0000-4000-8000-000000000005',
  'draw-session-response@example.test'
);

create temporary table draw_session_response_state (
  draft_result jsonb,
  final_result jsonb,
  reading_id uuid
);
insert into draw_session_response_state (reading_id)
values ('60000000-0000-4000-8000-000000000006');
grant all on table draw_session_response_state to authenticated;

select ok(
  not has_function_privilege(
    'authenticated',
    'public.persist_draw_session_draft_core(uuid,bigint,text,jsonb,jsonb)',
    'EXECUTE'
  )
    and not has_function_privilege(
      'authenticated',
      'public.finalize_draw_session_core(uuid,bigint,uuid,text,jsonb,jsonb)',
      'EXECUTE'
    ),
  'transaction core functions are not directly callable'
);

select ok(
  not has_function_privilege(
    'authenticated',
    'public.draw_session_card_response(uuid)',
    'EXECUTE'
  ),
  'complete-card response helper is not directly callable'
);

insert into public.readings (id, user_id, question_text_snapshot)
values (
  '60000000-0000-4000-8000-000000000006',
  '50000000-0000-4000-8000-000000000005',
  'DrawSession RPC response identity test'
);

set local role authenticated;
set local request.jwt.claims =
  '{"sub":"50000000-0000-4000-8000-000000000005","role":"authenticated"}';

update draw_session_response_state
set draft_result = public.persist_draw_session_draft(
  null,
  null,
  'single-card',
  '{"card_count":1,"spread_id":"single-card"}'::jsonb,
  '[{"tarot_card_id":0,"position_index":0,"spread_position_id":"single-card.reflection","position_snapshot":"Reflection","orientation":"upright","reversal_expression":null,"source":"drawn"}]'::jsonb
);

select ok(
  draft_result->'cards'->0->>'id' is not null,
  'draft RPC returns the persisted card id'
)
from draw_session_response_state;

select is(
  draft_result->'cards'->0->>'draw_session_id',
  draft_result->'session'->>'id',
  'draft RPC card references its persisted parent'
)
from draw_session_response_state;

update draw_session_response_state
set final_result = public.finalize_draw_session(
  (draft_result->'session'->>'id')::uuid,
  (draft_result->'session'->>'version')::bigint,
  reading_id,
  'single-card',
  '{"card_count":1,"spread_id":"single-card"}'::jsonb,
  '[{"tarot_card_id":0,"position_index":0,"spread_position_id":"single-card.reflection","position_snapshot":"Reflection","orientation":"upright","reversal_expression":null,"source":"drawn"}]'::jsonb
);

select is(
  final_result->'cards'->0->>'id',
  draft_result->'cards'->0->>'id',
  'finalize RPC returns the same persisted card identity'
)
from draw_session_response_state;

select is(
  final_result->'cards'->0->>'draw_session_id',
  final_result->'session'->>'id',
  'finalize RPC card references its saved parent'
)
from draw_session_response_state;

select * from finish();
rollback;

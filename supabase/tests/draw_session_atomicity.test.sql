begin;

create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(27);

insert into auth.users (id, email)
values
  ('10000000-0000-4000-8000-000000000001', 'draw-session-owner-1@example.test'),
  ('20000000-0000-4000-8000-000000000002', 'draw-session-owner-2@example.test');

create temporary table draw_session_test_state (
  draft_id uuid,
  saved_id uuid,
  rollback_id uuid,
  reading_id uuid
);
grant all on table draw_session_test_state to authenticated;

select ok(
  has_function_privilege(
    'authenticated',
    'public.persist_draw_session_draft(uuid,bigint,text,jsonb,jsonb)',
    'EXECUTE'
  ),
  'authenticated can execute draft persistence RPC'
);
select ok(
  has_function_privilege(
    'authenticated',
    'public.finalize_draw_session(uuid,bigint,uuid,text,jsonb,jsonb)',
    'EXECUTE'
  ),
  'authenticated can execute finalize RPC'
);
select ok(
  not has_function_privilege(
    'anon',
    'public.persist_draw_session_draft(uuid,bigint,text,jsonb,jsonb)',
    'EXECUTE'
  )
    and not has_function_privilege(
      'anon',
      'public.finalize_draw_session(uuid,bigint,uuid,text,jsonb,jsonb)',
      'EXECUTE'
    ),
  'anon cannot execute DrawSession mutation RPCs'
);
select ok(
  not has_table_privilege('authenticated', 'public.draw_sessions', 'INSERT')
    and not has_table_privilege('authenticated', 'public.draw_sessions', 'UPDATE')
    and not has_table_privilege('authenticated', 'public.draw_session_cards', 'INSERT')
    and not has_table_privilege('authenticated', 'public.draw_session_cards', 'UPDATE')
    and not has_table_privilege('authenticated', 'public.draw_session_cards', 'DELETE'),
  'obsolete direct mutation privileges are revoked'
);

set local role authenticated;
set local request.jwt.claims =
  '{"sub":"10000000-0000-4000-8000-000000000001","role":"authenticated"}';

insert into draw_session_test_state (draft_id)
select (
  public.persist_draw_session_draft(
    null,
    null,
    'single-card',
    '{"card_count":1,"spread_id":"single-card"}'::jsonb,
    '[{"tarot_card_id":0,"position_index":0,"spread_position_id":"single-card.reflection","position_snapshot":"Reflection","orientation":"upright","reversal_expression":null,"source":"drawn"}]'::jsonb
  )->'session'->>'id'
)::uuid;

select is(
  (
    public.persist_draw_session_draft(
      null,
      null,
      'single-card',
      '{"spread_id":"single-card","card_count":1}'::jsonb,
      '[{"source":"drawn","orientation":"upright","position_snapshot":"Reflection","spread_position_id":"single-card.reflection","position_index":0,"tarot_card_id":0,"reversal_expression":null}]'::jsonb
    )->'session'->>'id'
  )::uuid,
  (select draft_id from draw_session_test_state),
  'create retry returns the canonical existing draft'
);
select throws_ok(
  $$
    select public.persist_draw_session_draft(
      null,
      null,
      'single-card',
      '{"card_count":1,"spread_id":"single-card","question_text":"Different"}'::jsonb,
      '[{"tarot_card_id":0,"position_index":0,"spread_position_id":"single-card.reflection","position_snapshot":"Reflection","orientation":"upright","reversal_expression":null,"source":"drawn"}]'::jsonb
    )
  $$,
  '23505',
  'an active draw session draft already exists',
  'one user cannot create a different second active draft'
);
select is(
  (
    public.persist_draw_session_draft(
      (select draft_id from draw_session_test_state),
      0,
      'single-card',
      '{"card_count":1,"spread_id":"single-card"}'::jsonb,
      '[{"tarot_card_id":1,"position_index":0,"spread_position_id":"single-card.reflection","position_snapshot":"Reflection","orientation":"upright","reversal_expression":null,"source":"drawn"}]'::jsonb
    )->'session'->>'version'
  )::bigint,
  1::bigint,
  'draft replacement advances the internal version once'
);
select is(
  (
    public.persist_draw_session_draft(
      (select draft_id from draw_session_test_state),
      0,
      'single-card',
      '{"spread_id":"single-card","card_count":1}'::jsonb,
      '[{"source":"drawn","orientation":"upright","position_snapshot":"Reflection","spread_position_id":"single-card.reflection","position_index":0,"tarot_card_id":1,"reversal_expression":null}]'::jsonb
    )->'session'->>'version'
  )::bigint,
  1::bigint,
  'stale exact retry is idempotent'
);
select throws_ok(
  format(
    'select public.persist_draw_session_draft(%L::uuid,0,%L,%L::jsonb,%L::jsonb)',
    (select draft_id from draw_session_test_state),
    'single-card',
    '{"card_count":1,"spread_id":"single-card"}',
    '[{"tarot_card_id":2,"position_index":0,"spread_position_id":"single-card.reflection","position_snapshot":"Reflection","orientation":"upright","reversal_expression":null,"source":"drawn"}]'
  ),
  '40001',
  'draw session version conflict',
  'stale conflicting update is rejected'
);
select is(
  (select count(*) from public.draw_session_cards where draw_session_id = (
    select draft_id from draw_session_test_state
  )),
  1::bigint,
  'idempotent retry does not duplicate cards'
);

reset role;
insert into public.readings (id, user_id, question_text_snapshot)
values (
  '30000000-0000-4000-8000-000000000003',
  '10000000-0000-4000-8000-000000000001',
  'Atomic DrawSession test'
);
update draw_session_test_state
set reading_id = '30000000-0000-4000-8000-000000000003';

set local role authenticated;
select is(
  (
    public.finalize_draw_session(
      (select draft_id from draw_session_test_state),
      1,
      (select reading_id from draw_session_test_state),
      'single-card',
      '{"card_count":1,"spread_id":"single-card"}'::jsonb,
      '[{"tarot_card_id":1,"position_index":0,"spread_position_id":"single-card.reflection","position_snapshot":"Reflection","orientation":"upright","reversal_expression":null,"source":"drawn"}]'::jsonb
    )->'session'->>'status'
  ),
  'saved',
  'finalize atomically marks the parent saved'
);
select is(
  (
    select linked_reading_id
    from public.draw_sessions
    where id = (select draft_id from draw_session_test_state)
  ),
  (select reading_id from draw_session_test_state),
  'finalize links the DrawSession to the requested owned Reading'
);
update draw_session_test_state set saved_id = draft_id;
select is(
  (
    public.finalize_draw_session(
      (select saved_id from draw_session_test_state),
      1,
      (select reading_id from draw_session_test_state),
      'single-card',
      '{"spread_id":"single-card","card_count":1}'::jsonb,
      '[{"source":"drawn","orientation":"upright","position_snapshot":"Reflection","spread_position_id":"single-card.reflection","position_index":0,"tarot_card_id":1,"reversal_expression":null}]'::jsonb
    )->'session'->>'version'
  )::bigint,
  2::bigint,
  'finalize retry returns the existing saved snapshot'
);

set local request.jwt.claims =
  '{"sub":"20000000-0000-4000-8000-000000000002","role":"authenticated"}';
select is(
  (select count(*) from public.draw_sessions where id = (
    select saved_id from draw_session_test_state
  )),
  0::bigint,
  'RLS hides another user session'
);
select is(
  (select count(*) from public.draw_session_cards where draw_session_id = (
    select saved_id from draw_session_test_state
  )),
  0::bigint,
  'RLS hides another user card snapshot'
);
select throws_ok(
  format(
    'select public.persist_draw_session_draft(%L::uuid, 2, %L, %L::jsonb, %L::jsonb)',
    (select saved_id from draw_session_test_state),
    'single-card',
    '{"card_count":1,"spread_id":"single-card"}',
    '[{"tarot_card_id":1,"position_index":0,"spread_position_id":"single-card.reflection","position_snapshot":"Reflection","orientation":"upright","reversal_expression":null,"source":"drawn"}]'
  ),
  'P0002',
  'draw session not found',
  'RPC ownership check does not expose another user session'
);

reset role;
select throws_ok(
  format(
    'insert into public.draw_session_cards(user_id,draw_session_id,tarot_card_id,position_index,spread_position_id,position_snapshot,orientation,source) values (%L::uuid,%L::uuid,2,1,%L,%L,%L,%L)',
    '10000000-0000-4000-8000-000000000001',
    (select saved_id from draw_session_test_state),
    'extra', 'Extra', 'upright', 'manual'
  ),
  '22023',
  'draw session cards are immutable unless the parent is draft',
  'saved-card INSERT fails'
);
select throws_ok(
  format(
    'update public.draw_session_cards set position_snapshot = %L where draw_session_id = %L::uuid',
    'Changed', (select saved_id from draw_session_test_state)
  ),
  '22023',
  'draw session cards are immutable unless the parent is draft',
  'saved-card UPDATE fails'
);
select throws_ok(
  format(
    'delete from public.draw_session_cards where draw_session_id = %L::uuid',
    (select saved_id from draw_session_test_state)
  ),
  '22023',
  'draw session cards are immutable unless the parent is draft',
  'saved-card DELETE fails'
);
set local role authenticated;
set local request.jwt.claims =
  '{"sub":"10000000-0000-4000-8000-000000000001","role":"authenticated"}';
select lives_ok(
  format(
    'delete from public.draw_sessions where id = %L::uuid',
    (select saved_id from draw_session_test_state)
  ),
  'owner-controlled parent deletion can cascade through immutable children'
);

update draw_session_test_state
set rollback_id = (
  public.persist_draw_session_draft(
    null,
    null,
    'single-card',
    '{"card_count":1,"spread_id":"single-card"}'::jsonb,
    '[{"tarot_card_id":0,"position_index":0,"spread_position_id":"single-card.reflection","position_snapshot":"Original","orientation":"upright","reversal_expression":null,"source":"drawn"}]'::jsonb
  )->'session'->>'id'
)::uuid;
reset role;

create function pg_temp.fail_draw_card_delete() returns trigger
language plpgsql as $$ begin raise exception 'injected child delete failure'; end $$;
create trigger aa_test_fail_draw_card_delete
before delete on public.draw_session_cards
for each row execute function pg_temp.fail_draw_card_delete();
set local role authenticated;
select throws_ok(
  format(
    'select public.persist_draw_session_draft(%L::uuid,0,%L,%L::jsonb,%L::jsonb)',
    (select rollback_id from draw_session_test_state), 'single-card',
    '{"card_count":1,"spread_id":"single-card"}',
    '[{"tarot_card_id":1,"position_index":0,"spread_position_id":"single-card.reflection","position_snapshot":"Replacement","orientation":"upright","reversal_expression":null,"source":"drawn"}]'
  ),
  'P0001',
  'injected child delete failure',
  'child DELETE failure aborts the RPC'
);
reset role;
drop trigger aa_test_fail_draw_card_delete on public.draw_session_cards;
select is(
  (select tarot_card_id from public.draw_session_cards where draw_session_id = (
    select rollback_id from draw_session_test_state
  )),
  0::smallint,
  'child DELETE failure rolls back the complete snapshot'
);

create function pg_temp.fail_draw_card_insert() returns trigger
language plpgsql as $$ begin raise exception 'injected child insert failure'; end $$;
create trigger zz_test_fail_draw_card_insert
before insert on public.draw_session_cards
for each row execute function pg_temp.fail_draw_card_insert();
set local role authenticated;
select throws_ok(
  format(
    'select public.persist_draw_session_draft(%L::uuid,0,%L,%L::jsonb,%L::jsonb)',
    (select rollback_id from draw_session_test_state), 'single-card',
    '{"card_count":1,"spread_id":"single-card"}',
    '[{"tarot_card_id":1,"position_index":0,"spread_position_id":"single-card.reflection","position_snapshot":"Replacement","orientation":"upright","reversal_expression":null,"source":"drawn"}]'
  ),
  'P0001',
  'injected child insert failure',
  'child INSERT failure aborts the RPC'
);
reset role;
drop trigger zz_test_fail_draw_card_insert on public.draw_session_cards;
select is(
  (select tarot_card_id from public.draw_session_cards where draw_session_id = (
    select rollback_id from draw_session_test_state
  )),
  0::smallint,
  'child INSERT failure restores the deleted original snapshot'
);

create function pg_temp.fail_draw_parent_update() returns trigger
language plpgsql as $$ begin raise exception 'injected parent update failure'; end $$;
create trigger zz_test_fail_draw_parent_update
before update on public.draw_sessions
for each row execute function pg_temp.fail_draw_parent_update();
set local role authenticated;
select throws_ok(
  format(
    'select public.persist_draw_session_draft(%L::uuid,0,%L,%L::jsonb,%L::jsonb)',
    (select rollback_id from draw_session_test_state), 'single-card',
    '{"card_count":1,"spread_id":"single-card"}',
    '[{"tarot_card_id":1,"position_index":0,"spread_position_id":"single-card.reflection","position_snapshot":"Replacement","orientation":"upright","reversal_expression":null,"source":"drawn"}]'
  ),
  'P0001',
  'injected parent update failure',
  'parent UPDATE failure aborts the RPC after child replacement'
);
reset role;
drop trigger zz_test_fail_draw_parent_update on public.draw_sessions;
select is(
  (select tarot_card_id from public.draw_session_cards where draw_session_id = (
    select rollback_id from draw_session_test_state
  )),
  0::smallint,
  'parent UPDATE failure rolls child replacement back'
);
select is(
  (select version from public.draw_sessions where id = (
    select rollback_id from draw_session_test_state
  )),
  0::bigint,
  'all injected failure points preserve the parent version'
);

select * from finish();
rollback;

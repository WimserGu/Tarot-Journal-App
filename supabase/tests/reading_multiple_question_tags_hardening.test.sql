begin;

create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(48);

insert into auth.users(id, email) values
  ('10000000-0000-4000-8000-000000000501', 'multi-tag-hardening-owner@example.test'),
  ('10000000-0000-4000-8000-000000000502', 'multi-tag-hardening-other@example.test');

insert into public.topics(id, user_id, title) values
  ('11000000-0000-4000-8000-000000000501', '10000000-0000-4000-8000-000000000501', 'Owner topic'),
  ('11000000-0000-4000-8000-000000000502', '10000000-0000-4000-8000-000000000501', 'Owner destination topic'),
  ('11000000-0000-4000-8000-000000000503', '10000000-0000-4000-8000-000000000502', 'Other topic');

insert into public.question_tags(id, user_id, topic_id, name) values
  ('21000000-0000-4000-8000-000000000501', '10000000-0000-4000-8000-000000000501', '11000000-0000-4000-8000-000000000501', 'A'),
  ('21000000-0000-4000-8000-000000000502', '10000000-0000-4000-8000-000000000501', '11000000-0000-4000-8000-000000000501', 'B'),
  ('21000000-0000-4000-8000-000000000503', '10000000-0000-4000-8000-000000000501', '11000000-0000-4000-8000-000000000501', 'C'),
  ('21000000-0000-4000-8000-000000000504', '10000000-0000-4000-8000-000000000501', '11000000-0000-4000-8000-000000000501', 'Delete first'),
  ('21000000-0000-4000-8000-000000000505', '10000000-0000-4000-8000-000000000501', '11000000-0000-4000-8000-000000000501', 'Delete second'),
  ('21000000-0000-4000-8000-000000000506', '10000000-0000-4000-8000-000000000501', '11000000-0000-4000-8000-000000000501', 'Delete third'),
  ('21000000-0000-4000-8000-000000000507', '10000000-0000-4000-8000-000000000501', '11000000-0000-4000-8000-000000000501', 'Move me'),
  ('21000000-0000-4000-8000-000000000508', '10000000-0000-4000-8000-000000000502', '11000000-0000-4000-8000-000000000503', 'Other user');

create temporary table multi_tag_test_state (
  name text primary key,
  reading_id uuid not null
) on commit drop;
grant select, insert, update, delete on multi_tag_test_state to authenticated;

-- Simulate rows that existed before the migration, then replay the migration's
-- idempotent backfill twice.
set constraints all immediate;
alter table public.readings disable trigger readings_sync_legacy_question_tag_insert;
insert into public.readings(
  id, user_id, topic_id, question_tag_id, question_text_snapshot, status
) values
  ('31000000-0000-4000-8000-000000000501', '10000000-0000-4000-8000-000000000501', '11000000-0000-4000-8000-000000000501', '21000000-0000-4000-8000-000000000501', 'Legacy tagged', 'draft'),
  ('31000000-0000-4000-8000-000000000502', '10000000-0000-4000-8000-000000000501', '11000000-0000-4000-8000-000000000501', null, 'Legacy untagged', 'draft');
alter table public.readings enable trigger readings_sync_legacy_question_tag_insert;
set constraints all deferred;

insert into public.reading_question_tags(
  reading_id, question_tag_id, topic_id, user_id, tag_order
)
select id, question_tag_id, topic_id, user_id, 1
from public.readings
where question_tag_id is not null and topic_id is not null
on conflict (reading_id, question_tag_id) do nothing;

insert into public.reading_question_tags(
  reading_id, question_tag_id, topic_id, user_id, tag_order
)
select id, question_tag_id, topic_id, user_id, 1
from public.readings
where question_tag_id is not null and topic_id is not null
on conflict (reading_id, question_tag_id) do nothing;

select is(
  (select count(*)::integer from public.reading_question_tags
   where reading_id = '31000000-0000-4000-8000-000000000501'),
  1,
  'legacy single-tag rows are backfilled'
);
select is(
  (select count(*)::integer from public.reading_question_tags
   where reading_id = '31000000-0000-4000-8000-000000000501'
     and tag_order = 1),
  1,
  'the backfill is idempotent and keeps one ordered association'
);
select is(
  (select count(*)::integer from public.reading_question_tags
   where reading_id = '31000000-0000-4000-8000-000000000502'),
  0,
  'untagged legacy Readings are not backfilled'
);

set local role authenticated;
set local request.jwt.claims =
  '{"sub":"10000000-0000-4000-8000-000000000501","role":"authenticated"}';

select lives_ok(
  $$
    insert into multi_tag_test_state(name, reading_id)
    select 'ordered', public.create_reading_with_cards_multi_tag(
      '11000000-0000-4000-8000-000000000501', null,
      array[
        '21000000-0000-4000-8000-000000000502'::uuid,
        '21000000-0000-4000-8000-000000000501'::uuid,
        '21000000-0000-4000-8000-000000000502'::uuid,
        '21000000-0000-4000-8000-000000000503'::uuid
      ],
      'Ordered create', now(), 'UTC', null, 'draft', 'single-card', null, null,
      '[{"tarot_card_id":0,"position_order":1,"position_name":"Reflection","orientation":"upright","source":"manual","draw_session_id":null,"reversal_expression":null,"spread_position_id":"single-card.reflection","interpretation":null}]'::jsonb
    )
  $$,
  'the multi-tag create RPC accepts duplicate input safely'
);
select is(
  (select array_agg(question_tag_id order by tag_order)
   from public.reading_question_tags
   where reading_id = (select reading_id from multi_tag_test_state where name = 'ordered')),
  array[
    '21000000-0000-4000-8000-000000000502'::uuid,
    '21000000-0000-4000-8000-000000000501'::uuid,
    '21000000-0000-4000-8000-000000000503'::uuid
  ],
  'create preserves the first occurrence order'
);
select is(
  (select count(*)::integer from public.reading_question_tags
   where reading_id = (select reading_id from multi_tag_test_state where name = 'ordered')),
  3,
  'create removes duplicate tag associations'
);
select is(
  (select question_tag_id from public.readings
   where id = (select reading_id from multi_tag_test_state where name = 'ordered')),
  '21000000-0000-4000-8000-000000000502'::uuid,
  'create projects the first valid tag to the legacy column'
);
select is(
  (select count(*)::integer from public.reading_cards
   where reading_id = (select reading_id from multi_tag_test_state where name = 'ordered')),
  1,
  'create saves cards in the same atomic operation'
);

select throws_ok(
  $$
    select public.create_reading_with_cards_multi_tag(
      '11000000-0000-4000-8000-000000000501', null,
      array['21000000-0000-4000-8000-000000000501'::uuid],
      'Rollback create', now(), 'UTC', null, 'draft', 'single-card', null, null,
      '[]'::jsonb
    )
  $$,
  '22023',
  'cards must contain 1 to 10 positions',
  'an invalid card payload aborts multi-tag create'
);
select is(
  (select count(*)::integer from public.readings where question_text_snapshot = 'Rollback create'),
  0,
  'failed create leaves no Reading, cards, or tag associations'
);

select lives_ok(
  $$
    select public.update_reading_with_cards_multi_tag(
      (select reading_id from multi_tag_test_state where name = 'ordered'),
      '11000000-0000-4000-8000-000000000501', null,
      array[
        '21000000-0000-4000-8000-000000000503'::uuid,
        '21000000-0000-4000-8000-000000000501'::uuid
      ],
      'Ordered update', now(), 'UTC', null, 'draft', 'single-card', null, null,
      '[{"tarot_card_id":1,"position_order":1,"position_name":"Reflection","orientation":"upright","source":"manual","draw_session_id":null,"reversal_expression":null,"spread_position_id":"single-card.reflection","interpretation":null}]'::jsonb
    )
  $$,
  'the multi-tag update RPC replaces all associations atomically'
);
select is(
  (select array_agg(question_tag_id order by tag_order)
   from public.reading_question_tags
   where reading_id = (select reading_id from multi_tag_test_state where name = 'ordered')),
  array[
    '21000000-0000-4000-8000-000000000503'::uuid,
    '21000000-0000-4000-8000-000000000501'::uuid
  ],
  'update stores the replacement tags in input order'
);
select is(
  (select question_tag_id from public.readings
   where id = (select reading_id from multi_tag_test_state where name = 'ordered')),
  '21000000-0000-4000-8000-000000000503'::uuid,
  'update projects the first replacement tag'
);
select throws_ok(
  $$
    select public.update_reading_with_cards_multi_tag(
      (select reading_id from multi_tag_test_state where name = 'ordered'),
      '11000000-0000-4000-8000-000000000501', null,
      array['21000000-0000-4000-8000-000000000502'::uuid],
      'Rollback update', now(), 'UTC', null, 'draft', 'single-card', null, null,
      '[]'::jsonb
    )
  $$,
  '22023',
  'cards must contain 1 to 10 positions',
  'an invalid card payload aborts multi-tag update'
);
select is(
  (select question_text_snapshot from public.readings
   where id = (select reading_id from multi_tag_test_state where name = 'ordered')),
  'Ordered update',
  'failed update restores the Reading fields'
);
select is(
  (select array_agg(question_tag_id order by tag_order)
   from public.reading_question_tags
   where reading_id = (select reading_id from multi_tag_test_state where name = 'ordered')),
  array[
    '21000000-0000-4000-8000-000000000503'::uuid,
    '21000000-0000-4000-8000-000000000501'::uuid
  ],
  'failed update restores the previous tag set'
);

select lives_ok(
  $$
    insert into multi_tag_test_state(name, reading_id)
    select 'legacy', public.create_reading_with_cards(
      '11000000-0000-4000-8000-000000000501', null,
      '21000000-0000-4000-8000-000000000501',
      'Legacy client', now(), 'UTC', null, 'draft', 'single-card', null, null,
      '[{"tarot_card_id":0,"position_order":1,"position_name":"Reflection","orientation":"upright","source":"manual","draw_session_id":null,"reversal_expression":null,"spread_position_id":"single-card.reflection","interpretation":null}]'::jsonb
    )
  $$,
  'the legacy create RPC remains supported'
);
select is(
  (select array_agg(question_tag_id order by tag_order)
   from public.reading_question_tags
   where reading_id = (select reading_id from multi_tag_test_state where name = 'legacy')),
  array['21000000-0000-4000-8000-000000000501'::uuid],
  'legacy create synchronizes the association source of truth'
);
select lives_ok(
  $$
    select * from public.add_question_tags_to_readings(
      '11000000-0000-4000-8000-000000000501',
      array['21000000-0000-4000-8000-000000000502'::uuid],
      array[(select reading_id from multi_tag_test_state where name = 'legacy')]
    )
  $$,
  'batch append can add a second tag to a legacy Reading'
);
select lives_ok(
  $$
    select public.update_reading_with_cards(
      (select reading_id from multi_tag_test_state where name = 'legacy'),
      '11000000-0000-4000-8000-000000000501', null,
      '21000000-0000-4000-8000-000000000501',
      'Legacy other-field update', now(), 'UTC', 'notes only', 'draft', 'single-card', null, null,
      '[{"tarot_card_id":0,"position_order":1,"position_name":"Reflection","orientation":"upright","source":"manual","draw_session_id":null,"reversal_expression":null,"spread_position_id":"single-card.reflection","interpretation":null}]'::jsonb
    )
  $$,
  'legacy update can modify unrelated fields'
);
select is(
  (select array_agg(question_tag_id order by tag_order)
   from public.reading_question_tags
   where reading_id = (select reading_id from multi_tag_test_state where name = 'legacy')),
  array[
    '21000000-0000-4000-8000-000000000501'::uuid,
    '21000000-0000-4000-8000-000000000502'::uuid
  ],
  'legacy unrelated updates do not clear existing multi-tags'
);
select lives_ok(
  $$
    select public.update_reading_with_cards(
      (select reading_id from multi_tag_test_state where name = 'legacy'),
      '11000000-0000-4000-8000-000000000501', null,
      '21000000-0000-4000-8000-000000000503',
      'Legacy tag change', now(), 'UTC', null, 'draft', 'single-card', null, null,
      '[{"tarot_card_id":0,"position_order":1,"position_name":"Reflection","orientation":"upright","source":"manual","draw_session_id":null,"reversal_expression":null,"spread_position_id":"single-card.reflection","interpretation":null}]'::jsonb
    )
  $$,
  'legacy update can replace its projected tag'
);
select is(
  (select array_agg(question_tag_id order by tag_order)
   from public.reading_question_tags
   where reading_id = (select reading_id from multi_tag_test_state where name = 'legacy')),
  array['21000000-0000-4000-8000-000000000503'::uuid],
  'legacy tag changes intentionally converge to one association'
);
update public.readings
set interpretation = 'direct unrelated update'
where id = (select reading_id from multi_tag_test_state where name = 'legacy');
select is(
  (select count(*)::integer from public.reading_question_tags
   where reading_id = (select reading_id from multi_tag_test_state where name = 'legacy')),
  1,
  'direct unrelated Reading updates preserve associations'
);
update public.readings
set question_tag_id = '21000000-0000-4000-8000-000000000502'
where id = (select reading_id from multi_tag_test_state where name = 'legacy');
select is(
  (select array_agg(question_tag_id order by tag_order)
   from public.reading_question_tags
   where reading_id = (select reading_id from multi_tag_test_state where name = 'legacy')),
  array['21000000-0000-4000-8000-000000000502'::uuid],
  'direct legacy tag updates synchronize and converge associations'
);

select lives_ok(
  $$
    insert into multi_tag_test_state(name, reading_id)
    select 'delete-chain', public.create_reading_with_cards_multi_tag(
      '11000000-0000-4000-8000-000000000501', null,
      array[
        '21000000-0000-4000-8000-000000000504'::uuid,
        '21000000-0000-4000-8000-000000000505'::uuid,
        '21000000-0000-4000-8000-000000000506'::uuid
      ],
      'Delete chain', now(), 'UTC', null, 'draft', 'single-card', null, null,
      '[{"tarot_card_id":0,"position_order":1,"position_name":"Reflection","orientation":"upright","source":"manual","draw_session_id":null,"reversal_expression":null,"spread_position_id":"single-card.reflection","interpretation":null}]'::jsonb
    )
  $$,
  'a dedicated ordered tag set can be created for deletion tests'
);
delete from public.question_tags where id = '21000000-0000-4000-8000-000000000504';
select is(
  (select count(*)::integer from public.reading_question_tags
   where reading_id = (select reading_id from multi_tag_test_state where name = 'delete-chain')),
  2,
  'deleting the projected tag preserves other associations'
);
select is(
  (select question_tag_id from public.readings
   where id = (select reading_id from multi_tag_test_state where name = 'delete-chain')),
  '21000000-0000-4000-8000-000000000505'::uuid,
  'projection advances to the next tag_order value'
);
delete from public.question_tags where id = '21000000-0000-4000-8000-000000000505';
select is(
  (select question_tag_id from public.readings
   where id = (select reading_id from multi_tag_test_state where name = 'delete-chain')),
  '21000000-0000-4000-8000-000000000506'::uuid,
  'projection advances repeatedly in stable order'
);
delete from public.question_tags where id = '21000000-0000-4000-8000-000000000506';
select is(
  (select question_tag_id from public.readings
   where id = (select reading_id from multi_tag_test_state where name = 'delete-chain')),
  null::uuid,
  'deleting the final tag clears the compatibility projection'
);
delete from public.readings
where id = (select reading_id from multi_tag_test_state where name = 'legacy');
select is(
  (select count(*)::integer from public.reading_question_tags
   where reading_id = (select reading_id from multi_tag_test_state where name = 'legacy')),
  0,
  'deleting a Reading cascades its tag associations'
);

select throws_ok(
  $$
    select public.add_question_tags_to_readings(
      '11000000-0000-4000-8000-000000000501',
      array['21000000-0000-4000-8000-000000000508'::uuid],
      array[(select reading_id from multi_tag_test_state where name = 'ordered')]
    )
  $$,
  '42501',
  'question tag unavailable',
  'a tag from another Topic or user is rejected'
);

insert into public.readings(id, user_id, topic_id, question_text_snapshot, status) values
  ('31000000-0000-4000-8000-000000000503', '10000000-0000-4000-8000-000000000501', '11000000-0000-4000-8000-000000000501', 'Batch one', 'draft'),
  ('31000000-0000-4000-8000-000000000504', '10000000-0000-4000-8000-000000000501', '11000000-0000-4000-8000-000000000501', 'Batch two', 'draft');

select lives_ok(
  $$
    select * from public.add_question_tags_to_readings(
      '11000000-0000-4000-8000-000000000501',
      array[
        '21000000-0000-4000-8000-000000000501'::uuid,
        '21000000-0000-4000-8000-000000000501'::uuid,
        '21000000-0000-4000-8000-000000000502'::uuid
      ],
      array[
        '31000000-0000-4000-8000-000000000503'::uuid,
        '31000000-0000-4000-8000-000000000504'::uuid
      ]
    )
  $$,
  'batch append supports multiple Readings and duplicate input'
);
select is(
  (select count(*)::integer from public.reading_question_tags
   where reading_id in (
     '31000000-0000-4000-8000-000000000503',
     '31000000-0000-4000-8000-000000000504'
   )),
  4,
  'batch append does not create duplicate associations'
);
select is(
  (select array_agg(question_tag_id order by tag_order)
   from public.reading_question_tags
   where reading_id = '31000000-0000-4000-8000-000000000503'),
  array[
    '21000000-0000-4000-8000-000000000501'::uuid,
    '21000000-0000-4000-8000-000000000502'::uuid
  ],
  'batch append preserves existing tags and ordered additions'
);
select is(
  (select question_tag_id from public.readings
   where id = '31000000-0000-4000-8000-000000000504'),
  '21000000-0000-4000-8000-000000000501'::uuid,
  'batch append projects the first tag when no projection exists'
);

reset role;
insert into public.readings(id, user_id, topic_id, question_text_snapshot, status)
values ('31000000-0000-4000-8000-000000000505', '10000000-0000-4000-8000-000000000502', '11000000-0000-4000-8000-000000000503', 'Other batch target', 'draft');
set local role authenticated;
set local request.jwt.claims =
  '{"sub":"10000000-0000-4000-8000-000000000501","role":"authenticated"}';

select throws_ok(
  $$
    select * from public.add_question_tags_to_readings(
      '11000000-0000-4000-8000-000000000501',
      array['21000000-0000-4000-8000-000000000503'::uuid],
      array[
        '31000000-0000-4000-8000-000000000503'::uuid,
        '31000000-0000-4000-8000-000000000505'::uuid
      ]
    )
  $$,
  '42501',
  'reading unavailable',
  'batch append rejects a set containing an unavailable Reading'
);
select is(
  (select count(*)::integer from public.reading_question_tags
   where reading_id = '31000000-0000-4000-8000-000000000503'
     and question_tag_id = '21000000-0000-4000-8000-000000000503'),
  0,
  'a failed batch append rolls back changes to valid Readings'
);

reset role;
insert into public.readings(
  id, user_id, topic_id, question_tag_id, question_text_snapshot, status
) values (
  '31000000-0000-4000-8000-000000000506',
  '10000000-0000-4000-8000-000000000501',
  '11000000-0000-4000-8000-000000000501',
  '21000000-0000-4000-8000-000000000507',
  'Atomic Topic move',
  'draft'
);
select lives_ok(
  $$
    do $atomic_move$
    begin
      perform set_config('app.multi_tag_write', 'on', true);
      update public.readings
      set topic_id = '11000000-0000-4000-8000-000000000502'
      where id = '31000000-0000-4000-8000-000000000506';
      update public.question_tags
      set topic_id = '11000000-0000-4000-8000-000000000502'
      where id = '21000000-0000-4000-8000-000000000507';
      update public.reading_question_tags
      set topic_id = '11000000-0000-4000-8000-000000000502'
      where reading_id = '31000000-0000-4000-8000-000000000506';
      perform set_config('app.multi_tag_write', 'off', true);
      set constraints all immediate;
      set constraints all deferred;
    end
    $atomic_move$
  $$,
  'deferred composite foreign keys allow an atomic Topic move'
);
select is(
  (select topic_id from public.reading_question_tags
   where reading_id = '31000000-0000-4000-8000-000000000506'),
  '11000000-0000-4000-8000-000000000502'::uuid,
  'the moved association remains aligned with its Reading and tag'
);

select ok(
  (select condeferrable and condeferred
   from pg_constraint
   where conname = 'reading_question_tags_reading_owner_fkey'),
  'the Reading ownership foreign key is initially deferred'
);
select ok(
  (select condeferrable and condeferred
   from pg_constraint
   where conname = 'reading_question_tags_tag_owner_fkey'),
  'the tag ownership foreign key is initially deferred'
);
select ok(
  (select condeferrable and condeferred
   from pg_constraint
   where conname = 'readings_question_tag_topic_user_fkey'),
  'the legacy Reading projection foreign key is initially deferred'
);

set local role authenticated;
set local request.jwt.claims =
  '{"sub":"10000000-0000-4000-8000-000000000502","role":"authenticated"}';
select is(
  (select count(*)::integer from public.reading_question_tags
   where user_id = '10000000-0000-4000-8000-000000000501'),
  0,
  'RLS prevents another authenticated user from reading associations'
);
select throws_ok(
  $$
    insert into public.reading_question_tags(
      reading_id, question_tag_id, topic_id, user_id, tag_order
    ) values (
      '31000000-0000-4000-8000-000000000503',
      '21000000-0000-4000-8000-000000000503',
      '11000000-0000-4000-8000-000000000501',
      '10000000-0000-4000-8000-000000000501',
      3
    )
  $$,
  '42501',
  'new row violates row-level security policy for table "reading_question_tags"',
  'RLS prevents another authenticated user from inserting associations'
);
delete from public.reading_question_tags
where reading_id = '31000000-0000-4000-8000-000000000503';
reset role;
select is(
  (select count(*)::integer from public.reading_question_tags
   where reading_id = '31000000-0000-4000-8000-000000000503'),
  2,
  'RLS prevents another authenticated user from deleting associations'
);
select ok(
  not has_table_privilege('anon', 'public.reading_question_tags', 'SELECT'),
  'anon has no SELECT privilege on associations'
);
select ok(
  not has_function_privilege(
    'anon',
    'public.add_question_tags_to_readings(uuid,uuid[],uuid[])',
    'EXECUTE'
  ),
  'anon cannot execute the batch multi-tag RPC'
);

select * from finish();
rollback;

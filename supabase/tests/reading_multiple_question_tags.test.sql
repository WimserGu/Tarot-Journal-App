begin;

create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(18);

select has_table('public', 'reading_question_tags', 'the Reading-tag join table exists');
select ok(
  (select relrowsecurity from pg_class where oid = 'public.reading_question_tags'::regclass),
  'RLS is enabled on the join table'
);
select ok(
  has_function_privilege(
    'authenticated',
    'public.create_reading_with_cards_multi_tag(uuid,uuid,uuid[],text,timestamptz,text,text,text,text,uuid,jsonb,jsonb)',
    'EXECUTE'
  ),
  'authenticated can execute the multi-tag create RPC'
);
select ok(
  not has_function_privilege(
    'anon',
    'public.create_reading_with_cards_multi_tag(uuid,uuid,uuid[],text,timestamptz,text,text,text,text,uuid,jsonb,jsonb)',
    'EXECUTE'
  ),
  'anon cannot execute the multi-tag create RPC'
);

insert into auth.users(id, email) values
  ('10000000-0000-4000-8000-000000000401', 'multi-tag-owner@example.test'),
  ('10000000-0000-4000-8000-000000000402', 'multi-tag-other@example.test');

insert into public.topics(id, user_id, title) values
  ('11000000-0000-4000-8000-000000000401', '10000000-0000-4000-8000-000000000401', 'Owner topic'),
  ('11000000-0000-4000-8000-000000000402', '10000000-0000-4000-8000-000000000402', 'Other topic');

insert into public.question_tags(id, user_id, topic_id, name) values
  ('21000000-0000-4000-8000-000000000401', '10000000-0000-4000-8000-000000000401', '11000000-0000-4000-8000-000000000401', 'First'),
  ('21000000-0000-4000-8000-000000000402', '10000000-0000-4000-8000-000000000401', '11000000-0000-4000-8000-000000000401', 'Second'),
  ('21000000-0000-4000-8000-000000000403', '10000000-0000-4000-8000-000000000402', '11000000-0000-4000-8000-000000000402', 'Other');

set local role authenticated;
set local request.jwt.claims =
  '{"sub":"10000000-0000-4000-8000-000000000401","role":"authenticated"}';

select lives_ok(
  $$
    select public.create_reading_with_cards_multi_tag(
      '11000000-0000-4000-8000-000000000401', null,
      array['21000000-0000-4000-8000-000000000401'::uuid, '21000000-0000-4000-8000-000000000402'::uuid],
      'A question', now(), 'UTC', null, 'draft', 'single-card', null, null,
      '[{"tarot_card_id":0,"position_order":1,"position_name":"Reflection","orientation":"upright","source":"manual","draw_session_id":null,"reversal_expression":null,"spread_position_id":"single-card.reflection","interpretation":null}]'::jsonb
    )
  $$,
  'one Reading can be created with two tags'
);

select is(
  (select count(*)::integer from public.reading_question_tags),
  2,
  'both associations are stored'
);

select is(
  (select question_tag_id from public.readings limit 1),
  '21000000-0000-4000-8000-000000000401'::uuid,
  'the first selected tag remains available to legacy clients'
);

select throws_ok(
  $$
    select public.create_reading_with_cards_multi_tag(
      '11000000-0000-4000-8000-000000000401', null,
      array['21000000-0000-4000-8000-000000000403'::uuid],
      'Invalid tag', now(), 'UTC', null, 'draft', 'single-card', null, null,
      '[{"tarot_card_id":0,"position_order":1,"position_name":"Reflection","orientation":"upright","source":"manual","draw_session_id":null,"reversal_expression":null,"spread_position_id":"single-card.reflection","interpretation":null}]'::jsonb
    )
  $$,
  '42501',
  'question tag unavailable',
  'a tag owned by another user or Topic is rejected'
);

select lives_ok(
  $$
    select public.update_reading_with_cards_multi_tag(
      (select id from public.readings limit 1),
      '11000000-0000-4000-8000-000000000401', null,
      array['21000000-0000-4000-8000-000000000402'::uuid],
      'A question', now(), 'UTC', null, 'draft', 'single-card', null, null,
      '[{"tarot_card_id":0,"position_order":1,"position_name":"Reflection","orientation":"upright","source":"manual","draw_session_id":null,"reversal_expression":null,"spread_position_id":"single-card.reflection","interpretation":null}]'::jsonb
    )
  $$,
  'updating a Reading atomically replaces its complete tag set'
);

select is(
  (select array_agg(question_tag_id order by question_tag_id) from public.reading_question_tags),
  array['21000000-0000-4000-8000-000000000402'::uuid],
  'only the replacement tag remains after update'
);

select lives_ok(
  $$
    select public.update_reading_with_cards(
      (select id from public.readings limit 1),
      '11000000-0000-4000-8000-000000000401', null,
      '21000000-0000-4000-8000-000000000401',
      'Legacy client update', now(), 'UTC', null, 'draft', 'single-card', null, null,
      '[{"tarot_card_id":0,"position_order":1,"position_name":"Reflection","orientation":"upright","source":"manual","draw_session_id":null,"reversal_expression":null,"spread_position_id":"single-card.reflection","interpretation":null}]'::jsonb
    )
  $$,
  'the legacy single-tag update RPC remains supported'
);

select is(
  (select array_agg(question_tag_id order by question_tag_id) from public.reading_question_tags),
  array['21000000-0000-4000-8000-000000000401'::uuid],
  'a legacy tag change synchronizes the association source of truth'
);

insert into public.readings(id, user_id, topic_id, question_text_snapshot, status)
values (
  '31000000-0000-4000-8000-000000000402',
  '10000000-0000-4000-8000-000000000401',
  '11000000-0000-4000-8000-000000000401',
  'Batch target',
  'draft'
);

select lives_ok(
  $$
    select * from public.add_question_tags_to_readings(
      '11000000-0000-4000-8000-000000000401',
      array['21000000-0000-4000-8000-000000000401'::uuid, '21000000-0000-4000-8000-000000000402'::uuid],
      array['31000000-0000-4000-8000-000000000402'::uuid]
    )
  $$,
  'batch assignment appends multiple tags atomically'
);

select is(
  (select count(*)::integer from public.reading_question_tags where reading_id = '31000000-0000-4000-8000-000000000402'),
  2,
  'the batch target keeps both added tags'
);

delete from public.question_tags where id = '21000000-0000-4000-8000-000000000401';

select is(
  (select count(*)::integer from public.readings),
  2,
  'deleting a tag never deletes historical Readings'
);

select is(
  (select count(*)::integer from public.reading_question_tags where question_tag_id = '21000000-0000-4000-8000-000000000401'),
  0,
  'deleting a tag removes only its associations'
);

select is(
  (select count(*)::integer from public.reading_question_tags
   where reading_id = '31000000-0000-4000-8000-000000000402'
     and question_tag_id = '21000000-0000-4000-8000-000000000402'),
  1,
  'deleting the primary compatibility tag preserves the remaining associations'
);

select is(
  (select question_tag_id from public.readings
   where id = '31000000-0000-4000-8000-000000000402'),
  '21000000-0000-4000-8000-000000000402'::uuid,
  'the compatibility projection advances to the next remaining tag'
);

select * from finish();
rollback;

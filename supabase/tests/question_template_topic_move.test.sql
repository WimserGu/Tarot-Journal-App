begin;

create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(12);

insert into auth.users (id, email)
values
  ('10000000-0000-4000-8000-000000000101', 'template-owner@example.test'),
  ('20000000-0000-4000-8000-000000000202', 'other-template-owner@example.test');

insert into public.topics (id, user_id, title)
values
  (
    '11000000-0000-4000-8000-000000000101',
    '10000000-0000-4000-8000-000000000101',
    'Source'
  ),
  (
    '12000000-0000-4000-8000-000000000102',
    '10000000-0000-4000-8000-000000000101',
    'Destination'
  ),
  (
    '22000000-0000-4000-8000-000000000202',
    '20000000-0000-4000-8000-000000000202',
    'Other user'
  );

insert into public.question_templates (
  id,
  user_id,
  topic_id,
  question_text,
  frequency,
  display_order
)
values
  (
    '31000000-0000-4000-8000-000000000101',
    '10000000-0000-4000-8000-000000000101',
    '11000000-0000-4000-8000-000000000101',
    'Move me',
    'daily',
    1
  ),
  (
    '32000000-0000-4000-8000-000000000102',
    '10000000-0000-4000-8000-000000000101',
    '11000000-0000-4000-8000-000000000101',
    'Stay in source',
    'weekly',
    2
  ),
  (
    '33000000-0000-4000-8000-000000000103',
    '10000000-0000-4000-8000-000000000101',
    '12000000-0000-4000-8000-000000000102',
    'Already in destination',
    'as_needed',
    1
  ),
  (
    '34000000-0000-4000-8000-000000000104',
    '10000000-0000-4000-8000-000000000101',
    '11000000-0000-4000-8000-000000000101',
    'Has history',
    'daily',
    3
  );

insert into public.question_template_positions (
  user_id,
  question_template_id,
  position_order,
  position_name
)
values (
  '10000000-0000-4000-8000-000000000101',
  '31000000-0000-4000-8000-000000000101',
  1,
  'Old position'
);

insert into public.readings (
  id,
  user_id,
  topic_id,
  question_template_id,
  question_text_snapshot,
  status
)
values (
  '41000000-0000-4000-8000-000000000104',
  '10000000-0000-4000-8000-000000000101',
  '11000000-0000-4000-8000-000000000101',
  '34000000-0000-4000-8000-000000000104',
  'Has history',
  'completed'
);

select ok(
  has_function_privilege(
    'authenticated',
    'public.update_question_template(uuid,uuid,text,text,boolean,boolean,text[])',
    'EXECUTE'
  ),
  'authenticated can execute fixed-question updates'
);

select ok(
  not has_function_privilege(
    'anon',
    'public.update_question_template(uuid,uuid,text,text,boolean,boolean,text[])',
    'EXECUTE'
  ),
  'anon cannot execute fixed-question updates'
);

set local role authenticated;
set local request.jwt.claims =
  '{"sub":"10000000-0000-4000-8000-000000000101","role":"authenticated"}';

select is(
  public.update_question_template(
    '31000000-0000-4000-8000-000000000101',
    '12000000-0000-4000-8000-000000000102',
    'Moved question',
    'weekly',
    true,
    true,
    array['New first', 'New second']
  ),
  '31000000-0000-4000-8000-000000000101'::uuid,
  'an unread fixed question can move to another owned active Topic'
);

select is(
  (
    select topic_id
    from public.question_templates
    where id = '31000000-0000-4000-8000-000000000101'
  ),
  '12000000-0000-4000-8000-000000000102'::uuid,
  'the fixed question stores the destination Topic'
);

select is(
  (
    select display_order
    from public.question_templates
    where id = '31000000-0000-4000-8000-000000000101'
  ),
  2,
  'the moved fixed question is appended to the destination Topic'
);

select is(
  (
    select display_order
    from public.question_templates
    where id = '32000000-0000-4000-8000-000000000102'
  ),
  1,
  'the source Topic ordering is compacted after a move'
);

select results_eq(
  $$
    select question_text, frequency, is_pinned
    from public.question_templates
    where id = '31000000-0000-4000-8000-000000000101'
  $$,
  $$ values ('Moved question'::text, 'weekly'::text, true) $$,
  'other approved fixed-question edits are saved with the move'
);

select results_eq(
  $$
    select position_order, position_name
    from public.question_template_positions
    where question_template_id = '31000000-0000-4000-8000-000000000101'
    order by position_order
  $$,
  $$ values (1, 'New first'::text), (2, 'New second'::text) $$,
  'spread positions are replaced exactly once'
);

select throws_ok(
  $$
    select public.update_question_template(
      '34000000-0000-4000-8000-000000000104',
      '12000000-0000-4000-8000-000000000102',
      'Has history',
      'daily',
      true,
      false,
      array[]::text[]
    )
  $$,
  'P0001',
  'question template with readings cannot change topic',
  'a fixed question with Reading history cannot change Topic'
);

select is(
  (
    select topic_id
    from public.question_templates
    where id = '34000000-0000-4000-8000-000000000104'
  ),
  '11000000-0000-4000-8000-000000000101'::uuid,
  'a rejected move preserves the historical Topic relationship'
);

select throws_ok(
  $$
    select public.update_question_template(
      '32000000-0000-4000-8000-000000000102',
      '22000000-0000-4000-8000-000000000202',
      'Stay in source',
      'weekly',
      true,
      false,
      array[]::text[]
    )
  $$,
  '42501',
  'topic unavailable',
  'a fixed question cannot move to another user Topic'
);

select is(
  (
    select topic_id
    from public.question_templates
    where id = '32000000-0000-4000-8000-000000000102'
  ),
  '11000000-0000-4000-8000-000000000101'::uuid,
  'a rejected cross-user move leaves the fixed question unchanged'
);

select * from finish();

rollback;

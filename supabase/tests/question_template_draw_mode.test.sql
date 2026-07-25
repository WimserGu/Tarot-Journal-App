begin;

create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(8);

insert into auth.users (id, email)
values ('10000000-0000-4000-8000-000000000301', 'draw-mode-owner@example.test');

insert into public.topics (id, user_id, title)
values (
  '11000000-0000-4000-8000-000000000301',
  '10000000-0000-4000-8000-000000000301',
  'Daily questions'
);

insert into public.question_templates (
  id,
  user_id,
  topic_id,
  question_text,
  frequency,
  display_order
)
values (
  '31000000-0000-4000-8000-000000000301',
  '10000000-0000-4000-8000-000000000301',
  '11000000-0000-4000-8000-000000000301',
  'Legacy default',
  'daily',
  1
);

select is(
  (select draw_mode from public.question_templates where id = '31000000-0000-4000-8000-000000000301'),
  'single-card',
  'existing inserts default to the single-card draw mode'
);

select throws_ok(
  $$ update public.question_templates set draw_mode = 'invalid' where id = '31000000-0000-4000-8000-000000000301' $$,
  '23514',
  null,
  'the draw mode constraint rejects unsupported modes'
);

select ok(
  has_function_privilege(
    'authenticated',
    'public.create_question_template(uuid,text,text,boolean,boolean,text[],text)',
    'EXECUTE'
  ),
  'authenticated can create a question with a draw mode'
);

select ok(
  not has_function_privilege(
    'anon',
    'public.create_question_template(uuid,text,text,boolean,boolean,text[],text)',
    'EXECUTE'
  ),
  'anon cannot create a question with a draw mode'
);

set local role authenticated;
set local request.jwt.claims =
  '{"sub":"10000000-0000-4000-8000-000000000301","role":"authenticated"}';

select lives_ok(
  $$
    select public.create_question_template(
      '11000000-0000-4000-8000-000000000301',
      'Relationship path',
      'daily',
      true,
      false,
      array[]::text[],
      'three-cards'
    )
  $$,
  'the create RPC accepts a supported draw mode'
);

select is(
  (select draw_mode from public.question_templates where question_text = 'Relationship path'),
  'three-cards',
  'the create RPC stores the selected draw mode'
);

select is(
  public.update_question_template(
    '31000000-0000-4000-8000-000000000301',
    '11000000-0000-4000-8000-000000000301',
    'Legacy default',
    'daily',
    true,
    false,
    array[]::text[],
    'free-table'
  ),
  '31000000-0000-4000-8000-000000000301'::uuid,
  'the update RPC accepts a supported draw mode'
);

select is(
  (select draw_mode from public.question_templates where id = '31000000-0000-4000-8000-000000000301'),
  'free-table',
  'the update RPC stores the selected draw mode'
);

select * from finish();

rollback;

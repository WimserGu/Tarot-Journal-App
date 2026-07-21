begin;

create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(5);

insert into auth.users (id, email)
values ('40000000-0000-4000-8000-000000000004', 'card-interpretation@example.test');

insert into public.topics (id, user_id, title)
values (
  '50000000-0000-4000-8000-000000000005',
  '40000000-0000-4000-8000-000000000004',
  'Interpretation test'
);

create temporary table reading_card_interpretation_test_state (reading_id uuid);
grant all on table reading_card_interpretation_test_state to authenticated;

select ok(
  exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'reading_cards'
      and column_name = 'interpretation'
      and is_nullable = 'YES'
  ),
  'reading_cards.interpretation exists as a nullable column'
);

set local role authenticated;
set local request.jwt.claims =
  '{"sub":"40000000-0000-4000-8000-000000000004","role":"authenticated"}';

insert into reading_card_interpretation_test_state (reading_id)
select public.create_reading_with_cards(
  '50000000-0000-4000-8000-000000000005',
  null,
  null,
  'What should I notice?',
  now(),
  'UTC',
  null,
  'completed',
  'single-card',
  '[{"tarot_card_id":0,"position_order":1,"position_name":"Reflection","orientation":"upright","source":"manual","draw_session_id":null,"reversal_expression":null,"spread_position_id":"single-card.reflection","interpretation":"  Initial card interpretation  "}]'::jsonb
);

select isnt(
  (select reading_id from reading_card_interpretation_test_state),
  null::uuid,
  'create Reading RPC returns an id when a card interpretation is provided'
);

select is(
  (
    select interpretation
    from public.reading_cards
    where reading_id = (select reading_id from reading_card_interpretation_test_state)
  ),
  'Initial card interpretation',
  'card interpretation is trimmed, saved, and readable'
);

select is(
  public.update_reading_with_cards(
    (select reading_id from reading_card_interpretation_test_state),
    '50000000-0000-4000-8000-000000000005',
    null,
    null,
    'What should I notice?',
    now(),
    'UTC',
    null,
    'completed',
    'single-card',
    '[{"tarot_card_id":0,"position_order":1,"position_name":"Reflection","orientation":"upright","source":"manual","draw_session_id":null,"reversal_expression":null,"spread_position_id":"single-card.reflection","interpretation":"Updated card interpretation"}]'::jsonb
  ),
  (select reading_id from reading_card_interpretation_test_state),
  'update Reading RPC preserves the Reading id'
);

select is(
  (
    select interpretation
    from public.reading_cards
    where reading_id = (select reading_id from reading_card_interpretation_test_state)
  ),
  'Updated card interpretation',
  'updated card interpretation is readable'
);

select * from finish();
rollback;

begin;

create extension if not exists pgtap with schema extensions;
set search_path=public,extensions;
select plan(21);

insert into auth.users(id,email) values
  ('10000000-0000-4000-8000-000000000001','spread-owner@example.test'),
  ('20000000-0000-4000-8000-000000000002','spread-other@example.test');

select has_table('public','custom_spreads','custom_spreads exists');
select has_table('public','custom_spread_positions','custom_spread_positions exists');
select ok((select relrowsecurity from pg_class where oid='public.custom_spreads'::regclass),'custom_spreads has RLS');
select ok((select relrowsecurity from pg_class where oid='public.custom_spread_positions'::regclass),'positions have RLS');
select ok(not has_table_privilege('authenticated','public.custom_spreads','INSERT'),'direct template inserts are denied');
select ok(not has_table_privilege('authenticated','public.custom_spread_positions','INSERT'),'direct position inserts are denied');
select ok(not has_function_privilege('anon','public.save_custom_spread(uuid,timestamptz,text,text,integer,text,text,jsonb)','EXECUTE'),'anon cannot save templates');

set local role authenticated;
set local request.jwt.claims='{"sub":"10000000-0000-4000-8000-000000000001","role":"authenticated"}';

select lives_ok(
  $$select public.save_custom_spread(null,null,'单牌',null,1,'disabled','major',
    '[{"position_index":1,"title":"核心","description":null,"normalized_x":0.5,"normalized_y":0.5,"orientation":"portrait","z_index":1}]'::jsonb)$$,
  'one-card template can be created'
);

select lives_ok(
  $$select public.save_custom_spread(null,null,'十牌',null,10,'dual','full',
    (select jsonb_agg(jsonb_build_object(
      'position_index',n,'title','牌位 '||n,'description',null,'normalized_x',(n-1)::double precision/9,
      'normalized_y',0.5,'orientation',case when n%2=0 then 'landscape' else 'portrait' end,'z_index',n
    ) order by n) from generate_series(1,10)n))$$,
  'ten-card template can be created'
);

select throws_ok(
  $$select public.save_custom_spread(null,null,'零牌',null,0,'dual','full','[]'::jsonb)$$,
  '22023','invalid custom spread','zero-card templates are rejected'
);
select throws_ok(
  $$select public.save_custom_spread(null,null,'十一牌',null,11,'dual','full','[]'::jsonb)$$,
  '22023','invalid custom spread','templates above ten cards are rejected'
);
select throws_ok(
  $$select public.save_custom_spread(null,null,'重复编号',null,2,'dual','full',
    '[{"position_index":1,"title":"A","normalized_x":0.2,"normalized_y":0.5,"orientation":"portrait","z_index":1},
      {"position_index":1,"title":"B","normalized_x":0.8,"normalized_y":0.5,"orientation":"portrait","z_index":2}]'::jsonb)$$,
  '22023','invalid custom spread position structure','duplicate indexes are rejected'
);
select throws_ok(
  $$select public.save_custom_spread(null,null,'越界坐标',null,1,'dual','full',
    '[{"position_index":1,"title":"A","normalized_x":1.2,"normalized_y":0.5,"orientation":"portrait","z_index":1}]'::jsonb)$$,
  '22023','invalid custom spread positions','coordinates outside zero to one are rejected'
);

select lives_ok(
  $test$do $block$ begin
    for n in 3..10 loop
      perform public.save_custom_spread(null,null,'补足 '||n,null,1,'standard','minor',
        '[{"position_index":1,"title":"A","normalized_x":0.5,"normalized_y":0.5,"orientation":"portrait","z_index":1}]'::jsonb);
    end loop;
  end $block$;$test$,
  'owner can reach exactly ten templates'
);
select throws_ok(
  $$select public.save_custom_spread(null,null,'第十一个',null,1,'standard','full',
    '[{"position_index":1,"title":"A","normalized_x":0.5,"normalized_y":0.5,"orientation":"portrait","z_index":1}]'::jsonb)$$,
  'P0001','custom spread limit reached','database rejects an eleventh template'
);

set local request.jwt.claims='{"sub":"20000000-0000-4000-8000-000000000002","role":"authenticated"}';
select lives_ok(
  $$select public.save_custom_spread(null,null,'其他用户',null,1,'standard','full',
    '[{"position_index":1,"title":"A","normalized_x":0.5,"normalized_y":0.5,"orientation":"portrait","z_index":1}]'::jsonb)$$,
  'another user has an independent allowance'
);
select is((select count(*)::integer from public.custom_spreads),1,'RLS hides the first user templates');
select throws_ok(
  $$select public.delete_custom_spread(
    (select id from public.custom_spreads where user_id='10000000-0000-4000-8000-000000000001' limit 1),null)$$,
  'P0002','custom spread not found','another user cannot delete an owner template'
);

reset role;
insert into public.topics(id,user_id,title) values(
  '30000000-0000-4000-8000-000000000003','10000000-0000-4000-8000-000000000001','历史'
);
insert into public.readings(
  id,user_id,topic_id,question_text_snapshot,reading_at,reading_timezone,status,
  spread_id,custom_spread_id,custom_spread_snapshot
)
select
  '40000000-0000-4000-8000-000000000004','10000000-0000-4000-8000-000000000001',
  '30000000-0000-4000-8000-000000000003','问题',now(),'UTC','completed',null,spread.id,
  jsonb_build_object(
    'source_spread_id',spread.id,'name',spread.name,'description',spread.description,
    'card_count',spread.card_count,'reversal_mode',spread.reversal_mode,'deck_mode',spread.deck_mode,
    'positions',(select jsonb_agg(jsonb_build_object(
      'source_position_id',position.id,'position_index',position.position_index,'title',position.title,
      'description',position.description,'normalized_x',position.normalized_x,'normalized_y',position.normalized_y,
      'orientation',position.orientation,'z_index',position.z_index
    ) order by position.position_index) from public.custom_spread_positions position where position.spread_id=spread.id)
  )
from public.custom_spreads spread
where spread.user_id='10000000-0000-4000-8000-000000000001' and spread.name='单牌';

set local role authenticated;
set local request.jwt.claims='{"sub":"10000000-0000-4000-8000-000000000001","role":"authenticated"}';
select throws_ok(
  $$update public.readings
    set custom_spread_snapshot=custom_spread_snapshot||'{"name":"Changed"}'::jsonb
    where id='40000000-0000-4000-8000-000000000004'$$,
  '22023','custom spread snapshot is immutable','Reading snapshots cannot be edited'
);
select public.delete_custom_spread(
  (select custom_spread_id from public.readings where id='40000000-0000-4000-8000-000000000004'),null
);
select is((select count(*)::integer from public.readings where id='40000000-0000-4000-8000-000000000004'),1,'deleting a template keeps its Reading');
select ok((select custom_spread_id is null and custom_spread_snapshot->>'name'='单牌' from public.readings where id='40000000-0000-4000-8000-000000000004'),'template deletion nulls only the source id and keeps the snapshot');

select * from finish();
rollback;

-- Проверки Row Level Security. Любая ошибка останавливает тест.
\set ON_ERROR_STOP on
set client_min_messages = warning;

create schema test;
create or replace function test.as_user(u uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, false);
end $$;

-- Два пользователя; триггер создаёт им профили и зоны.
insert into auth.users(id, email) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'a@test'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'b@test');

do $$ begin
  assert (select count(*) from public.zones where user_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa') = 3, 'default zones for A';
  assert (select count(*) from public.profiles) = 2, 'profiles created';
end $$;

grant usage on schema test to authenticated;
grant execute on all functions in schema test to authenticated;
select set_config('test.a_zone', (select id::text from public.zones where user_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa' limit 1), false);
set role authenticated;

-- ---------- A создаёт данные
select test.as_user('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa');
insert into public.goals(id, title, zone_id)
  select '11111111-1111-1111-1111-111111111111', 'Пробежать полумарафон', id from public.zones where name = 'Спорт';
insert into public.tasks(id, title, goal_id, date, start_time, duration_min)
  values ('22222222-2222-2222-2222-222222222222', 'Пробежка 5 км', '11111111-1111-1111-1111-111111111111', '2026-12-20', '07:00', 40);
insert into public.feedback(rating, text, app_version) values (5, 'Нравится', '0.1.0');

do $$ begin
  assert (select count(*) from public.zones) = 3, 'A sees own 3 zones only';
  assert (select count(*) from public.goals) = 1, 'A sees own goal';
  assert (select count(*) from public.tasks) = 1, 'A sees own task';
  assert (select count(*) from public.profiles) = 1, 'A sees only own profile';
end $$;

-- ---------- B ничего из этого не видит
select test.as_user('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb');
do $$ begin
  assert (select count(*) from public.zones) = 3, 'B sees only own zones';
  assert (select count(*) from public.zones where user_id <> 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb') = 0, 'B cannot see A zones';
  assert (select count(*) from public.goals) = 0, 'B cannot see A goals';
  assert (select count(*) from public.tasks) = 0, 'B cannot see A tasks';
  assert (select count(*) from public.feedback) = 0, 'B cannot see A feedback';
  assert (select count(*) from public.profiles) = 1, 'B sees only own profile';
end $$;

-- B не может изменить чужое (update молча затрагивает 0 строк)
do $$ declare n int; begin
  update public.tasks set title = 'взлом' where id = '22222222-2222-2222-2222-222222222222';
  get diagnostics n = row_count;
  assert n = 0, 'B cannot update A task';
  update public.goals set title = 'взлом' where id = '11111111-1111-1111-1111-111111111111';
  get diagnostics n = row_count;
  assert n = 0, 'B cannot update A goal';
end $$;

-- B не может удалить строки вообще (нет права delete)
do $$ begin
  begin
    delete from public.tasks;
    raise exception 'delete must be denied';
  exception when insufficient_privilege then null;
  end;
end $$;

-- B не может создать задачу от имени A
do $$ begin
  begin
    insert into public.tasks(title, owner_id, author_id)
      values ('подброс', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa');
    raise exception 'insert for another owner must fail';
  exception when insufficient_privilege then null;
  end;
end $$;

-- B не может привязать свою задачу к чужой цели или зоне
do $$ begin
  begin
    insert into public.tasks(title, goal_id) values ('к чужой цели', '11111111-1111-1111-1111-111111111111');
    raise exception 'link to foreign goal must fail';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.goals(title, zone_id) values ('к чужой зоне', current_setting('test.a_zone')::uuid);
    raise exception 'link to foreign zone must fail';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.tasks(title, parent_id) values ('к чужой задаче', '22222222-2222-2222-2222-222222222222');
    raise exception 'link to foreign parent task must fail';
  exception when insufficient_privilege then null;
  end;
end $$;

-- B не может переписать владельца своей задачи на A
insert into public.tasks(id, title) values ('33333333-3333-3333-3333-333333333333', 'Моя задача B');
do $$ begin
  begin
    update public.tasks set owner_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa' where id = '33333333-3333-3333-3333-333333333333';
    raise exception 'owner change must fail';
  exception when insufficient_privilege then null;
  end;
end $$;

-- app_config менять нельзя
do $$ begin
  begin
    update public.app_config set value = '9.9.9';
    raise exception 'app_config update must be denied';
  exception when insufficient_privilege then null;
  end;
end $$;

-- ---------- анонимный пользователь видит только app_config
reset role;
set role anon;
select set_config('request.jwt.claims', '', false);
do $$ begin
  assert (select count(*) from public.app_config) = 2, 'anon reads app_config';
  begin
    perform count(*) from public.tasks;
    raise exception 'anon must not read tasks';
  exception when insufficient_privilege then null;
  end;
end $$;

-- ---------- удаление аккаунта B удаляет всё B и не трогает A
reset role;
set role authenticated;
select test.as_user('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb');
select public.delete_my_account();
reset role;
do $$ begin
  assert (select count(*) from auth.users where id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb') = 0, 'B removed';
  assert (select count(*) from public.tasks where owner_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb') = 0, 'B tasks removed';
  assert (select count(*) from public.zones where user_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb') = 0, 'B zones removed';
  assert (select count(*) from public.tasks where owner_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa') = 1, 'A untouched';
end $$;

select 'RLS: all checks passed' as result;

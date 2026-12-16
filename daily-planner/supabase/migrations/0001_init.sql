-- «Мой ежедневник» — схема этапа 1.
-- Правило совместимости: миграции только ДОБАВЛЯЮТ (новые таблицы, новые
-- необязательные колонки). Ничего не переименовываем и не удаляем, пока
-- в app_config.min_client_version не поднята версия, которая это не использует.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- helpers
create or replace function public.set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ---------------------------------------------------------------- profiles
create table public.profiles (
  id           uuid primary key references auth.users(id) on delete cascade,
  display_name text check (char_length(display_name) <= 80),
  timezone     text not null default 'Europe/Moscow',
  locale       text not null default 'ru',
  theme        text not null default 'system' check (theme in ('system','light','dark')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- ---------------------------------------------------------------- zones
create table public.zones (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name              text not null check (char_length(name) between 1 and 60),
  color             text not null check (color ~ '^#[0-9a-fA-F]{6}$'),
  sort_order        int  not null default 0,
  is_hidden         boolean not null default false,
  target_hours_week numeric(5,1) check (target_hours_week is null or target_hours_week between 0 and 168),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  deleted_at        timestamptz
);
create index zones_user_idx on public.zones(user_id);

-- ---------------------------------------------------------------- goals
create table public.goals (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null default auth.uid() references auth.users(id) on delete cascade,
  zone_id          uuid references public.zones(id) on delete set null,
  title            text not null check (char_length(title) between 1 and 200),
  why              text check (char_length(why) <= 2000),
  success_criteria text check (char_length(success_criteria) <= 2000),
  start_date       date not null default current_date,
  due_date         date,
  status           text not null default 'active' check (status in ('active','done','archived')),
  sort_order       int  not null default 0,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  deleted_at       timestamptz,
  check (due_date is null or due_date >= start_date)
);
create index goals_user_idx on public.goals(user_id);

-- ---------------------------------------------------------------- stages (этапы цели, необязательно)
create table public.stages (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  goal_id    uuid not null references public.goals(id) on delete cascade,
  title      text not null check (char_length(title) between 1 and 200),
  due_date   date,
  sort_order int  not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index stages_goal_idx on public.stages(goal_id);

-- ---------------------------------------------------------------- tasks (и подзадачи через parent_id)
create table public.tasks (
  id                 uuid primary key default gen_random_uuid(),
  owner_id           uuid not null default auth.uid() references auth.users(id) on delete cascade,
  author_id          uuid not null default auth.uid() references auth.users(id) on delete cascade,
  zone_id            uuid references public.zones(id)  on delete set null,
  goal_id            uuid references public.goals(id)  on delete set null,
  stage_id           uuid references public.stages(id) on delete set null,
  parent_id          uuid references public.tasks(id)  on delete cascade,
  title              text not null check (char_length(title) between 1 and 500),
  note               text check (char_length(note) <= 10000),
  date               date,                 -- null = «Входящие»
  start_time         time,                 -- null = «без времени»
  duration_min       int  check (duration_min is null or duration_min between 5 and 1440),
  priority           smallint not null default 2 check (priority between 1 and 3),
  recurrence         text,                 -- правило повтора (RRULE), используется с этапа 2
  remind_before_min  int  check (remind_before_min is null or remind_before_min between 0 and 10080),
  status             text not null default 'todo' check (status in ('todo','done','cancelled')),
  completed_at       timestamptz,
  sort_order         int  not null default 0,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  deleted_at         timestamptz,
  check (start_time is null or date is not null)
);
create index tasks_owner_date_idx on public.tasks(owner_id, date);
create index tasks_goal_idx on public.tasks(goal_id);

-- ---------------------------------------------------------------- feedback
create table public.feedback (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references auth.users(id) on delete cascade,
  rating          smallint check (rating between 1 and 5),
  text            text check (char_length(text) <= 5000),
  screenshot_path text,
  app_version     text not null check (char_length(app_version) <= 40),
  screen          text check (char_length(screen) <= 200),
  platform        text check (char_length(platform) <= 40),
  user_agent      text check (char_length(user_agent) <= 500),
  status          text not null default 'new',
  created_at      timestamptz not null default now(),
  check (rating is not null or char_length(coalesce(text,'')) > 0)
);
create index feedback_user_idx on public.feedback(user_id);

-- ---------------------------------------------------------------- app_config (поддержка старых версий)
create table public.app_config (
  key   text primary key,
  value text not null
);
insert into public.app_config(key, value) values
  ('min_client_version', '0.1.0'),
  ('latest_client_version', '0.1.0');

-- ---------------------------------------------------------------- updated_at triggers
create trigger profiles_updated before update on public.profiles for each row execute function public.set_updated_at();
create trigger zones_updated    before update on public.zones    for each row execute function public.set_updated_at();
create trigger goals_updated    before update on public.goals    for each row execute function public.set_updated_at();
create trigger stages_updated   before update on public.stages   for each row execute function public.set_updated_at();
create trigger tasks_updated    before update on public.tasks    for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------- ownership helpers (для проверок ссылок)
create or replace function public.owns_zone(z uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select z is null or exists (select 1 from public.zones where id = z and user_id = auth.uid())
$$;
create or replace function public.owns_goal(g uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select g is null or exists (select 1 from public.goals where id = g and user_id = auth.uid())
$$;
create or replace function public.owns_stage(s uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select s is null or exists (select 1 from public.stages where id = s and user_id = auth.uid())
$$;
create or replace function public.owns_task(t uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select t is null or exists (select 1 from public.tasks where id = t and owner_id = auth.uid())
$$;

-- ---------------------------------------------------------------- Row Level Security
alter table public.profiles   enable row level security;
alter table public.zones      enable row level security;
alter table public.goals      enable row level security;
alter table public.stages     enable row level security;
alter table public.tasks      enable row level security;
alter table public.feedback   enable row level security;
alter table public.app_config enable row level security;

-- profiles: только свой
create policy profiles_select on public.profiles for select to authenticated using (id = auth.uid());
create policy profiles_update on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- zones
create policy zones_select on public.zones for select to authenticated using (user_id = auth.uid());
create policy zones_insert on public.zones for insert to authenticated with check (user_id = auth.uid());
create policy zones_update on public.zones for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- goals
create policy goals_select on public.goals for select to authenticated using (user_id = auth.uid());
create policy goals_insert on public.goals for insert to authenticated
  with check (user_id = auth.uid() and public.owns_zone(zone_id));
create policy goals_update on public.goals for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid() and public.owns_zone(zone_id));

-- stages
create policy stages_select on public.stages for select to authenticated using (user_id = auth.uid());
create policy stages_insert on public.stages for insert to authenticated
  with check (user_id = auth.uid() and public.owns_goal(goal_id));
create policy stages_update on public.stages for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid() and public.owns_goal(goal_id));

-- tasks: на этапе 1 автор = владелец. Задачи между близкими добавятся на этапе 3.
create policy tasks_select on public.tasks for select to authenticated using (owner_id = auth.uid());
create policy tasks_insert on public.tasks for insert to authenticated
  with check (owner_id = auth.uid() and author_id = auth.uid()
              and public.owns_zone(zone_id) and public.owns_goal(goal_id)
              and public.owns_stage(stage_id) and public.owns_task(parent_id));
create policy tasks_update on public.tasks for update to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid() and author_id = auth.uid()
              and public.owns_zone(zone_id) and public.owns_goal(goal_id)
              and public.owns_stage(stage_id) and public.owns_task(parent_id));

-- feedback: пользователь отправляет и видит только свои отзывы, менять не может
create policy feedback_select on public.feedback for select to authenticated using (user_id = auth.uid());
create policy feedback_insert on public.feedback for insert to authenticated with check (user_id = auth.uid());

-- app_config: читать могут все, писать — никто из приложения
create policy app_config_read on public.app_config for select to anon, authenticated using (true);

-- Удаление строк из приложения не разрешено: удаление «мягкое» (deleted_at),
-- чтобы работала отмена и будущая синхронизация. Полное удаление — только
-- вместе с аккаунтом (функция ниже).

-- ---------------------------------------------------------------- grants
revoke all on public.profiles, public.zones, public.goals, public.stages, public.tasks, public.feedback, public.app_config from anon;
grant select, update                 on public.profiles   to authenticated;
grant select, insert, update         on public.zones, public.goals, public.stages, public.tasks to authenticated;
grant select, insert                 on public.feedback   to authenticated;
grant select                         on public.app_config to anon, authenticated;

-- ---------------------------------------------------------------- новый пользователь: профиль + зоны
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles(id, timezone)
    values (new.id, coalesce(new.raw_user_meta_data->>'timezone', 'Europe/Moscow'))
    on conflict (id) do nothing;
  insert into public.zones(user_id, name, color, sort_order) values
    (new.id, 'Семья',  '#F6B48F', 0),
    (new.id, 'Спорт',  '#B9DC6A', 1),
    (new.id, 'Работа', '#8CC4EE', 2);
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------- полное удаление аккаунта
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'not authenticated';
  end if;
  -- каскадом удаляет profiles, zones, goals, stages, tasks, feedback
  delete from auth.users where id = uid;
end $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

revoke all on function public.owns_zone(uuid), public.owns_goal(uuid), public.owns_stage(uuid), public.owns_task(uuid) from public, anon;
grant execute on function public.owns_zone(uuid), public.owns_goal(uuid), public.owns_stage(uuid), public.owns_task(uuid) to authenticated;

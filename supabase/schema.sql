-- 이미 프로젝트에 messages 테이블이 만들어져 있어요. (새 프로젝트에서만 실행)
-- 채팅 기록은 로그인한 사용자별로 저장되고, 본인 것만 볼 수 있어요.
create table if not exists messages (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id),
  role text not null,
  content text not null,
  created_at timestamptz default now()
);
alter table messages enable row level security;
create policy "own messages read" on messages
  for select to authenticated using (user_id = (select auth.uid()));

-- 에이전트를 쓰는 사람 목록 (로그인할 때마다 앱이 자동으로 기록)
create table if not exists agent_users (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  created_at timestamptz not null default now(),
  last_login timestamptz not null default now()
);
alter table agent_users enable row level security;
create policy "agent_users select own" on agent_users
  for select to authenticated using (id = (select auth.uid()));
create policy "agent_users insert own" on agent_users
  for insert to authenticated with check (id = (select auth.uid()));
create policy "agent_users update own" on agent_users
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

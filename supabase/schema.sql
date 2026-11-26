-- Execute uma vez, em um projeto Supabase novo, pelo SQL Editor.
begin;
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

create table public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 2 and 60),
  owner_id uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);
create table public.household_members (
  household_id uuid not null references public.households(id) on delete cascade,
  user_id uuid not null references auth.users(id),
  display_name text not null check (char_length(btrim(display_name)) between 1 and 60),
  joined_at timestamptz not null default now(),
  primary key (household_id, user_id),
  unique(user_id) -- Uma casa por conta nesta primeira versão.
);
create table public.entries (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  created_by uuid not null default auth.uid() references auth.users(id),
  type text not null check (type in ('income', 'expense', 'saving')),
  amount_cents bigint not null check (amount_cents between 1 and 999999999),
  date date not null check (date between '2000-01-01' and '2100-12-31'),
  category text not null,
  description text not null default '' check (char_length(description) <= 160),
  created_at timestamptz not null default now(),
  check (type <> 'expense' or category in ('Mercado', 'Moradia', 'Contas da casa', 'Transporte', 'Alimentação', 'Saúde', 'Lazer', 'Educação', 'Compras', 'Outros')),
  foreign key (household_id, created_by) references public.household_members(household_id, user_id)
);
create index entries_household_date on public.entries(household_id, date);
create table public.monthly_goals (
  household_id uuid not null references public.households(id) on delete cascade,
  month date not null check (extract(day from month) = 1 and month between '2000-01-01' and '2100-12-01'),
  amount_cents bigint not null check (amount_cents between 1 and 999999999),
  primary key (household_id, month)
);
create table private.invitations (
  token_hash bytea primary key,
  household_id uuid not null references public.households(id) on delete cascade,
  expires_at timestamptz not null default now() + interval '48 hours',
  used_at timestamptz
);
alter table private.invitations enable row level security;
revoke all on private.invitations from public, anon, authenticated;

-- Helpers sem argumentos de usuário: a identidade vem do JWT validado pelo Supabase.
create function private.is_member(home uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.household_members where household_id = home and user_id = (select auth.uid()));
$$;
create function private.is_owner(home uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.households where id = home and owner_id = (select auth.uid()));
$$;
revoke all on function private.is_member(uuid), private.is_owner(uuid) from public, anon;
grant execute on function private.is_member(uuid), private.is_owner(uuid) to authenticated;

alter table public.households enable row level security;
alter table public.household_members enable row level security;
alter table public.entries enable row level security;
alter table public.monthly_goals enable row level security;

create policy household_read on public.households for select to authenticated using (private.is_member(id));
create policy members_read on public.household_members for select to authenticated using (private.is_member(household_id));
create policy entries_read on public.entries for select to authenticated using (private.is_member(household_id));
create policy entries_create on public.entries for insert to authenticated with check (created_by = (select auth.uid()) and private.is_member(household_id));
create policy entries_edit on public.entries for update to authenticated using (created_by = (select auth.uid()) and private.is_member(household_id)) with check (created_by = (select auth.uid()) and private.is_member(household_id));
create policy entries_delete on public.entries for delete to authenticated using (created_by = (select auth.uid()) and private.is_member(household_id));
create policy goals_read on public.monthly_goals for select to authenticated using (private.is_member(household_id));
create policy goals_create on public.monthly_goals for insert to authenticated with check (private.is_owner(household_id));
create policy goals_edit on public.monthly_goals for update to authenticated using (private.is_owner(household_id)) with check (private.is_owner(household_id));

-- Revoga privilégios padrão e libera apenas os campos que o cliente pode alterar.
revoke all on public.households, public.household_members, public.entries, public.monthly_goals from anon, authenticated;
grant select on public.households, public.household_members, public.entries, public.monthly_goals to authenticated;
grant insert (household_id, created_by, type, amount_cents, date, category, description), delete on public.entries to authenticated;
grant update (type, amount_cents, date, category, description) on public.entries to authenticated;
grant insert, update on public.monthly_goals to authenticated;

create function public.create_household(house_name text, member_name text) returns uuid language plpgsql security definer set search_path = '' as $$
declare home uuid;
begin
  if auth.uid() is null then raise exception 'Entre na sua conta.'; end if;
  if exists(select 1 from public.household_members where user_id = auth.uid()) then raise exception 'Você já participa de uma casa.'; end if;
  insert into public.households(name, owner_id) values (btrim(house_name), auth.uid()) returning id into home;
  insert into public.household_members(household_id, user_id, display_name) values (home, auth.uid(), btrim(member_name));
  return home;
end;
$$;
create function public.create_invitation(home uuid) returns text language plpgsql security definer set search_path = '' as $$
declare code text;
begin
  if not private.is_owner(home) then raise exception 'Somente o responsável pode convidar moradores.'; end if;
  code := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  -- Gerar outro código revoga todos os convites ainda disponíveis desta casa.
  delete from private.invitations where household_id = home;
  insert into private.invitations(token_hash, household_id) values (sha256(convert_to(code, 'UTF8')), home);
  return code;
end;
$$;
create function public.join_household(invite_code text, member_name text) returns uuid language plpgsql security definer set search_path = '' as $$
declare invite private.invitations%rowtype;
begin
  if auth.uid() is null then raise exception 'Entre na sua conta.'; end if;
  if exists(select 1 from public.household_members where user_id = auth.uid()) then raise exception 'Você já participa de uma casa.'; end if;
  if invite_code !~ '^[a-f0-9]{64}$' then raise exception 'Código inválido ou expirado.'; end if;
  select * into invite from private.invitations where token_hash = sha256(convert_to(invite_code, 'UTF8')) and expires_at > now() and used_at is null for update;
  if not found then raise exception 'Código inválido ou expirado.'; end if;
  insert into public.household_members(household_id, user_id, display_name) values (invite.household_id, auth.uid(), btrim(member_name));
  update private.invitations set used_at = now() where token_hash = invite.token_hash;
  return invite.household_id;
end;
$$;
revoke all on function public.create_household(text,text), public.create_invitation(uuid), public.join_household(text,text) from public, anon;
grant execute on function public.create_household(text,text), public.create_invitation(uuid), public.join_household(text,text) to authenticated;

-- Atualizações da casa e dos dados financeiros. DELETE informa somente a chave;
-- o cliente refaz uma consulta autorizada por RLS, nunca aplica o payload direto.
do $$ begin
  if exists(select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.entries, public.monthly_goals, public.household_members;
  end if;
end $$;
commit;

-- Auditoria SOMENTE LEITURA. Não retorna emails, senhas, tokens ou lançamentos.
-- Execute no SQL Editor do seu projeto para conferir a configuração efetiva.
select n.nspname as schema_name, c.relname as table_name, c.relrowsecurity as rls_enabled,
  has_table_privilege('anon', c.oid, 'SELECT') as anon_can_select,
  has_table_privilege('anon', c.oid, 'INSERT') as anon_can_insert,
  has_table_privilege('anon', c.oid, 'UPDATE') as anon_can_update,
  has_table_privilege('anon', c.oid, 'DELETE') as anon_can_delete
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relname in ('households','household_members','entries','monthly_goals')
order by c.relname;

select schemaname, tablename, policyname, roles, cmd, qual, with_check
from pg_policies
where schemaname = 'public' and tablename in ('households','household_members','entries','monthly_goals')
order by tablename, policyname;

select n.nspname as schema_name, p.proname as function_name,
  p.prosecdef as security_definer, p.proconfig as function_settings,
  has_function_privilege('anon', p.oid, 'EXECUTE') as anon_can_execute
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where (n.nspname = 'public' and p.proname in ('create_household','create_invitation','join_household'))
or (n.nspname = 'private' and p.proname in ('is_member','is_owner'))
order by schema_name, function_name;

select grantee, table_schema, table_name, privilege_type
from information_schema.role_table_grants
where table_schema = 'private' and table_name = 'invitations'
and grantee in ('PUBLIC','anon','authenticated');

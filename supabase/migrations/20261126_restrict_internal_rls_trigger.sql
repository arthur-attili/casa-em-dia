-- Função interna de event trigger: não é uma RPC para visitantes ou moradores.
-- A execução do gatilho pelo PostgreSQL permanece habilitada.
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;

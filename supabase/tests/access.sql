-- Teste transacional: pode ser executado no SQL Editor após schema.sql.
-- Não deixa usuários ou dados de teste persistidos.
begin;
insert into auth.users(id) values ('10000000-0000-0000-0000-000000000001'), ('10000000-0000-0000-0000-000000000002'), ('10000000-0000-0000-0000-000000000003'), ('10000000-0000-0000-0000-000000000004');
set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000001', true);
select public.create_household('Casa A', 'Ana');
insert into public.entries(household_id, type, amount_cents, date, category) select id, 'expense', 12345, '2026-11-01', 'Mercado' from public.households;
select set_config('test.invite', public.create_invitation((select id from public.households)), true);
select set_config('test.home_a', (select id::text from public.households), true);
select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000002', true);
do $$ begin
  if (select count(*) from public.entries) <> 0 then raise exception 'Vazamento para não membro'; end if;
end $$;
select public.join_household(current_setting('test.invite'), 'Lucas');
do $$ declare changed integer; begin
  if (select count(*) from public.entries) <> 1 then raise exception 'Membro não leu gasto'; end if;
  update public.entries set amount_cents = 999;
  get diagnostics changed = row_count;
  if changed <> 0 then raise exception 'Membro editou gasto alheio'; end if;
  delete from public.entries;
  get diagnostics changed = row_count;
  if changed <> 0 then raise exception 'Membro excluiu gasto alheio'; end if;
  begin
    insert into public.monthly_goals(household_id,month,amount_cents) values (current_setting('test.home_a')::uuid,'2026-11-01',100);
    raise exception 'Membro alterou meta';
  exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000003', true);
do $$ begin
  begin
    perform public.join_household(current_setting('test.invite'), 'Intruso');
    raise exception 'Convite reutilizado';
  exception when raise_exception then if sqlerrm <> 'Código inválido ou expirado.' then raise; end if; end;
end $$;
select public.create_household('Casa B', 'Bia');
do $$ begin
  if (select count(*) from public.entries) <> 0 then raise exception 'Vazamento entre casas'; end if;
  begin
    insert into public.entries(household_id, type, amount_cents,date,category) values (current_setting('test.home_a')::uuid,'expense',100,'2026-11-01','Mercado');
    raise exception 'Escrita em casa alheia';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.entries(household_id,created_by,type,amount_cents,date,category) select id,'10000000-0000-0000-0000-000000000001','expense',100,'2026-11-01','Mercado' from public.households;
    raise exception 'Autor falsificado';
  exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000001', true);
do $$ declare changed integer; begin
  update public.entries set amount_cents = 20000;
  get diagnostics changed = row_count;
  if changed <> 1 then raise exception 'Autor não conseguiu editar'; end if;
  begin
    update public.entries set created_by = '10000000-0000-0000-0000-000000000002';
    raise exception 'Permitiu trocar autor';
  exception when insufficient_privilege then null; end;
  begin
    update public.entries set household_id = gen_random_uuid();
    raise exception 'Permitiu trocar casa';
  exception when insufficient_privilege then null; end;
end $$;
insert into public.monthly_goals(household_id,month,amount_cents) select id,'2026-11-01',150000 from public.households;
reset role;
update private.invitations set used_at = null, expires_at = now() - interval '1 day';
set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000004', true);
do $$ begin
  begin
    perform public.join_household(current_setting('test.invite'), 'Dani');
    raise exception 'Aceitou convite expirado';
  exception when raise_exception then if sqlerrm <> 'Código inválido ou expirado.' then raise; end if; end;
end $$;
reset role;
set local role anon;
do $$ begin
  begin
    perform public.create_household('Casa C', 'Anon');
    raise exception 'Anon criou casa';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
rollback;

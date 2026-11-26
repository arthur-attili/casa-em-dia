-- Testes sobre registros fictícios, com IDs aleatórios. Não lê dados reais.
-- A transação sempre termina em ROLLBACK; nenhum usuário recebe email.
begin;
do $$
declare
  actor_a uuid := gen_random_uuid();
  actor_b uuid := gen_random_uuid();
  actor_c uuid := gen_random_uuid();
  home_a uuid;
  home_b uuid;
  entry_a uuid;
  invitation text;
  touched integer;
begin
  insert into auth.users(id) values (actor_a), (actor_b), (actor_c);

  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', actor_a::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub',actor_a,'role','authenticated')::text, true);
  home_a := public.create_household('Security audit A', 'Fictitious A');
  insert into public.entries(household_id,type,amount_cents,date,category,description)
    values(home_a,'expense',100,current_date,'Mercado','Temporary security test') returning id into entry_a;
  invitation := public.create_invitation(home_a);

  perform set_config('request.jwt.claim.sub', actor_b::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub',actor_b,'role','authenticated')::text, true);
  home_b := public.create_household('Security audit B', 'Fictitious B');
  if exists(select 1 from public.households where id=home_a) then raise exception 'FAIL: cross-house read'; end if;
  if exists(select 1 from public.household_members where household_id=home_a) then raise exception 'FAIL: cross-house members'; end if;
  if exists(select 1 from public.entries where id=entry_a) then raise exception 'FAIL: cross-house entries'; end if;
  update public.entries set amount_cents=200 where id=entry_a;
  get diagnostics touched=row_count;
  if touched<>0 then raise exception 'FAIL: cross-house edit'; end if;
  delete from public.entries where id=entry_a;
  get diagnostics touched=row_count;
  if touched<>0 then raise exception 'FAIL: cross-house delete'; end if;
  begin
    insert into public.entries(household_id,type,amount_cents,date,category) values(home_a,'expense',100,current_date,'Mercado');
    raise exception 'FAIL: cross-house insert';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.entries(household_id,created_by,type,amount_cents,date,category) values(home_b,actor_a,'expense',100,current_date,'Mercado');
    raise exception 'FAIL: forged author';
  exception when insufficient_privilege then null; end;
  begin
    perform public.create_invitation(home_a);
    raise exception 'FAIL: invite by non-owner';
  exception when raise_exception then
    if sqlerrm <> 'Somente o responsável pode convidar moradores.' then raise; end if;
  end;

  perform set_config('request.jwt.claim.sub', actor_c::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub',actor_c,'role','authenticated')::text, true);
  if public.join_household(invitation,'Fictitious C') <> home_a then raise exception 'FAIL: invite redemption'; end if;
  if not exists(select 1 from public.entries where id=entry_a) then raise exception 'FAIL: member cannot read'; end if;
  update public.entries set amount_cents=200 where id=entry_a;
  get diagnostics touched=row_count;
  if touched<>0 then raise exception 'FAIL: member edits another author'; end if;
  begin
    insert into public.monthly_goals(household_id,month,amount_cents) values(home_a,date_trunc('month',current_date)::date,100);
    raise exception 'FAIL: member changes goal';
  exception when insufficient_privilege then null; end;
  begin
    perform 1 from private.invitations where household_id=home_a;
    raise exception 'FAIL: member reads invitation table';
  exception when insufficient_privilege then null; end;

  perform set_config('request.jwt.claim.sub', actor_a::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub',actor_a,'role','authenticated')::text, true);
  update public.entries set amount_cents=300 where id=entry_a;
  get diagnostics touched=row_count;
  if touched<>1 then raise exception 'FAIL: author cannot edit'; end if;
  begin
    update public.entries set created_by=actor_c where id=entry_a;
    raise exception 'FAIL: author identity mutable';
  exception when insufficient_privilege then null; end;
  begin
    update public.entries set household_id=home_b where id=entry_a;
    raise exception 'FAIL: household identity mutable';
  exception when insufficient_privilege then null; end;

  execute 'reset role';
  execute 'set local role anon';
  begin
    perform 1 from public.entries where id=entry_a;
    raise exception 'FAIL: anonymous reads';
  exception when insufficient_privilege then null; end;
  begin
    perform public.create_household('Forbidden','Anonymous');
    raise exception 'FAIL: anonymous RPC';
  exception when insufficient_privilege then null; end;
  execute 'reset role';
end $$;
rollback;
select 'PASS' as isolation_audit, 'rolled_back' as fictitious_records;

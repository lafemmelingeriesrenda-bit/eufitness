\set ON_ERROR_STOP 1
insert into auth.users (id, email, raw_user_meta_data) values
 ('00000000-0000-0000-0000-00000000000a','p@x','{"full_name":"Pedro Personal"}'),
 ('00000000-0000-0000-0000-00000000000b','n@x','{"full_name":"Nina Nutri"}'),
 ('00000000-0000-0000-0000-000000000001','a1@x','{"full_name":"Ana Aluna"}'),
 ('00000000-0000-0000-0000-000000000002','a2@x','{"full_name":"Beto Aluno"}'),
 ('00000000-0000-0000-0000-00000000000c','q@x','{"full_name":"Quinn Outro"}'),
 ('00000000-0000-0000-0000-000000000003','b1@x','{"full_name":"Bia Outra"}');
create or replace function pg_temp.as_user(u text) returns void language sql as $$ select set_config('request.jwt.claim.sub', u, false); $$;
set role authenticated;
-- P cria assessoria e convites
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
select public.create_organization('Assessoria P', 'CREF1') as org \gset
insert into public.invites (organization_id, invited_by, role, code) values
 (:'org','00000000-0000-0000-0000-00000000000a','aluno','c1'),
 (:'org','00000000-0000-0000-0000-00000000000a','aluno','c2'),
 (:'org','00000000-0000-0000-0000-00000000000a','nutri','cn');
select pg_temp.as_user('00000000-0000-0000-0000-000000000001'); select public.accept_invite('c1');
select pg_temp.as_user('00000000-0000-0000-0000-000000000002'); select public.accept_invite('c2');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b'); select public.accept_invite('cn','CRN1');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
select public.create_organization('Assessoria Q', 'CREF2') as orgq \gset
insert into public.invites (organization_id, invited_by, role, code) values (:'orgq','00000000-0000-0000-0000-00000000000c','aluno','cq');
select pg_temp.as_user('00000000-0000-0000-0000-000000000003'); select public.accept_invite('cq');

-- P configura
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
select count(*) as planos_seed from public.billing_plans where organization_id = :'org';
insert into public.billing_settings (organization_id, pix_key, fixed_cost) values (:'org', 'pix@p', 400);
select id as mensal from public.billing_plans where organization_id = :'org' and name = 'Mensal' \gset
insert into public.student_billing (organization_id, student_id, plan_id, amount, method) values (:'org','00000000-0000-0000-0000-000000000001', :'mensal', 220, 'Pix');
insert into public.payments (organization_id, student_id, paid_on, amount, method) values (:'org','00000000-0000-0000-0000-000000000001', current_date - 20, 220, 'Pix');
insert into public.expenses (organization_id, spent_on, description, amount) values (:'org', current_date, 'Elásticos', 89);
insert into public.schedule_slots (organization_id, professional_id, student_id, weekday, starts_at) values (:'org','00000000-0000-0000-0000-00000000000a','00000000-0000-0000-0000-000000000001', 1, '06:00') returning id as slot \gset
insert into public.extra_sessions (organization_id, professional_id, student_id, on_date, starts_at) values (:'org','00000000-0000-0000-0000-00000000000a','00000000-0000-0000-0000-000000000001', current_date + 2, '10:00');
\echo '-- futuro deve falhar'
\set ON_ERROR_STOP 0
insert into public.payments (organization_id, student_id, paid_on, amount) values (:'org','00000000-0000-0000-0000-000000000001', current_date + 5, 220);
\echo '-- P cobrando aluno de outra assessoria deve falhar'
insert into public.payments (organization_id, student_id, paid_on, amount) values (:'org','00000000-0000-0000-0000-000000000003', current_date, 220);
insert into public.payments (organization_id, student_id, paid_on, amount) values (:'orgq','00000000-0000-0000-0000-000000000003', current_date, 220);

\echo '-- Aluna A1: vê o próprio, my_billing, não vê gastos nem ajustes, desmarca a própria aula'
select pg_temp.as_user('00000000-0000-0000-0000-000000000001');
select * from public.my_billing();
select count(*) as pag_a1 from public.payments;
select count(*) as gastos_a1 from public.expenses;
select count(*) as ajustes_a1 from public.billing_settings;
insert into public.slot_exceptions (slot_id, on_date, reason) values (:'slot', current_date + 7, 'viagem');
insert into public.payments (organization_id, student_id, paid_on, amount) values (:'org','00000000-0000-0000-0000-000000000001', current_date, 1);
update public.student_billing set amount = 1;
select amount from public.student_billing;

\echo '-- A2: não vê nada da A1'
select pg_temp.as_user('00000000-0000-0000-0000-000000000002');
select (select count(*) from public.payments) p, (select count(*) from public.schedule_slots) s, (select count(*) from public.student_billing) b, (select count(*) from public.slot_exceptions) e, (select count(*) from public.extra_sessions) x;
insert into public.slot_exceptions (slot_id, on_date) values (:'slot', current_date + 14);
select * from public.my_billing();

\echo '-- Nutri: não gerencia cobrança'
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
select count(*) as ajustes_nutri from public.billing_settings;
select count(*) as gastos_nutri from public.expenses;
insert into public.payments (organization_id, student_id, paid_on, amount) values (:'org','00000000-0000-0000-0000-000000000001', current_date, 10);

\echo '-- Q (outra assessoria): nada'
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
select (select count(*) from public.payments where organization_id = :'org') p, (select count(*) from public.billing_settings where organization_id = :'org') s, (select count(*) from public.expenses where organization_id=:'org') g, (select count(*) from public.schedule_slots where organization_id=:'org') sl;
insert into public.expenses (organization_id, spent_on, description, amount) values (:'org', current_date, 'x', 1);

\echo '-- P vê tudo'
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
select (select count(*) from public.payments) p, (select count(*) from public.expenses) g, (select count(*) from public.slot_exceptions) e;

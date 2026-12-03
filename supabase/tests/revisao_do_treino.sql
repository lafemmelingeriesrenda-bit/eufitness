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
-- P monta rascunhos de treino para Ana e Beto
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
insert into public.plans (student_id, kind, organization_id, draft) values
 ('00000000-0000-0000-0000-000000000001','treino',:'org','{"dias":[]}'),
 ('00000000-0000-0000-0000-000000000002','treino',:'org','{"dias":[]}');

\set ON_ERROR_STOP 0
\echo '== P aprova o treino da Ana começando hoje, revisão em 4 semanas'
select public.approve_plan('00000000-0000-0000-0000-000000000001','treino', current_date, current_date + 28) is not null;
select starts_on = current_date as inicio_ok, review_on = current_date + 28 as revisao_ok from public.plans where student_id = '00000000-0000-0000-0000-000000000001';
\echo '== aprovação antiga (sem datas) continua funcionando e deixa sem data'
select public.approve_plan('00000000-0000-0000-0000-000000000002','treino') is not null;
select starts_on is null as sem_inicio, review_on is null as sem_revisao from public.plans where student_id = '00000000-0000-0000-0000-000000000002';
\echo '== revisão antes do início (erro esperado)'
select public.approve_plan('00000000-0000-0000-0000-000000000001','treino', current_date, current_date);
\echo '== P adia a revisão da Ana em 1 semana (1 linha)'
update public.plans set review_on = review_on + 7 where student_id = '00000000-0000-0000-0000-000000000001' and kind = 'treino';
select review_on = current_date + 35 as adiado from public.plans where student_id = '00000000-0000-0000-0000-000000000001';
\echo '== P não põe a revisão antes do início (erro esperado)'
update public.plans set review_on = starts_on - 1 where student_id = '00000000-0000-0000-0000-000000000001' and kind = 'treino';
\echo '== P não mexe no início pelo app (erro esperado)'
update public.plans set starts_on = current_date - 30 where student_id = '00000000-0000-0000-0000-000000000001' and kind = 'treino';
\echo '== nutri não adia a revisão do treino (0 linhas)'
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
update public.plans set review_on = review_on + 7 where student_id = '00000000-0000-0000-0000-000000000001' and kind = 'treino';
\echo '== nutri não aprova o treino com datas (erro esperado)'
select public.approve_plan('00000000-0000-0000-0000-000000000001','treino', current_date, current_date + 28);
\echo '== Ana vê a revisão no my_plans e não mexe na data (0 linhas)'
select pg_temp.as_user('00000000-0000-0000-0000-000000000001');
select kind, review_on = current_date + 35 as revisao_ok, starts_on = current_date as inicio_ok from public.my_plans();
update public.plans set review_on = review_on + 70 where student_id = '00000000-0000-0000-0000-000000000001';
\echo '== Q (outra assessoria) não vê nem adia o treino da Ana (0 e 0 linhas)'
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
select count(*) from public.plans where student_id = '00000000-0000-0000-0000-000000000001';
update public.plans set review_on = review_on + 7 where student_id = '00000000-0000-0000-0000-000000000001';
\echo '== a data da Ana continua a de P'
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
select review_on = current_date + 35 as intacta from public.plans where student_id = '00000000-0000-0000-0000-000000000001';

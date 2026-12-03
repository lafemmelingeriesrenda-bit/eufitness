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

\set ON_ERROR_STOP 0
\echo '== P (personal) vê 8 modelos da plataforma'
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
select count(*) from public.plan_templates;
select id as t1 from public.plan_templates where name like 'Hipertrofia · ABC' \gset
\echo '== aluno vê 0'
select pg_temp.as_user('00000000-0000-0000-0000-000000000001'); select count(*) from public.plan_templates;
\echo '== aluno não pode aplicar (erro esperado)'
select public.apply_template(:'t1','00000000-0000-0000-0000-000000000001') is not null;
\echo '== P aplica para Ana'
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
select jsonb_array_length(public.apply_template(:'t1','00000000-0000-0000-0000-000000000001')->'dias');
select kind, template_id = :'t1' as mesmo, draft_by_agent, published is null as nao_publicado from public.plans;
\echo '== nutri não aplica treino (erro esperado)'
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
select public.apply_template(:'t1','00000000-0000-0000-0000-000000000001');
\echo '== P não aplica em aluna de outra assessoria (erro esperado)'
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
select public.apply_template(:'t1','00000000-0000-0000-0000-000000000003');
\echo '== P cria modelo da assessoria'
insert into public.plan_templates (organization_id, kind, name, content) values (:'org','treino','Meu ABC','{"dias":[]}') returning id as mt \gset
\echo '== P não cria modelo da plataforma (erro esperado)'
insert into public.plan_templates (organization_id, kind, name, content) values (null,'treino','Falso','{}');
\echo '== P não cria modelo de dieta (erro esperado)'
insert into public.plan_templates (organization_id, kind, name, content) values (:'org','dieta','Dieta','{}');
\echo '== P não edita modelo da plataforma (0 linhas)'
update public.plan_templates set name='x' where id = :'t1';
\echo '== P não mexe em times_used (erro esperado)'
update public.plan_templates set times_used = 99 where id = :'mt';
\echo '== Q (outra assessoria) não vê o modelo de P e não aplica'
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
select count(*) from public.plan_templates;
select public.apply_template(:'mt','00000000-0000-0000-0000-000000000003');
\echo '== Q aplica modelo da plataforma na aluna dele; times_used'
select public.apply_template(:'t1','00000000-0000-0000-0000-000000000003') is not null;
select times_used from public.plan_templates where id = :'t1';
\echo '== P apaga o próprio modelo'
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
delete from public.plan_templates where id = :'mt';
select count(*) from public.plan_templates;

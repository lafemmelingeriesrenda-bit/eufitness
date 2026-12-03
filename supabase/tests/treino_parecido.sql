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
-- Ana responde a anamnese
select pg_temp.as_user('00000000-0000-0000-0000-000000000001');
insert into public.anamneses (student_id, organization_id, goal, experience, training_days, training_place, session_minutes)
 values ('00000000-0000-0000-0000-000000000001', :'org', 'massa', 'intermediario', 4, 'academia', 60);
-- P monta e aprova o treino da Ana; Beto ainda não tem treino
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
insert into public.plans (student_id, kind, organization_id, draft) values
 ('00000000-0000-0000-0000-000000000001','treino',:'org','{"dias":[{"nome":"Treino A"}]}');
select public.approve_plan('00000000-0000-0000-0000-000000000001','treino') is not null;

\set ON_ERROR_STOP 0
\echo '== P vê o treino da Ana como base para o Beto (1 linha, com o perfil)'
select full_name, goal, experience, training_days, training_place, session_minutes, content->'dias'->0->>'nome' as dia
 from public.treinos_parecidos('00000000-0000-0000-0000-000000000002');
\echo '== para a própria Ana, o treino dela não aparece (0)'
select count(*) from public.treinos_parecidos('00000000-0000-0000-0000-000000000001');
\echo '== P grava a origem do rascunho do Beto (1 linha)'
insert into public.plans (student_id, kind, organization_id, draft, base_student_id, draft_origin)
 values ('00000000-0000-0000-0000-000000000002','treino',:'org','{"dias":[]}','00000000-0000-0000-0000-000000000001','{"dias":[]}');
update public.plans set agent_changes = '[{"tipo":"trocar"}]', draft_origin = '{"dias":[1]}'
 where student_id = '00000000-0000-0000-0000-000000000002' and kind = 'treino';
\echo '== nutri não vê bases nem mexe na origem do treino (0 e 0 linhas)'
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
select count(*) from public.treinos_parecidos('00000000-0000-0000-0000-000000000002');
update public.plans set base_student_id = null where student_id = '00000000-0000-0000-0000-000000000002' and kind = 'treino';
\echo '== aluno não vê bases (0)'
select pg_temp.as_user('00000000-0000-0000-0000-000000000002');
select count(*) from public.treinos_parecidos('00000000-0000-0000-0000-000000000002');
\echo '== Q (outra assessoria) não vê bases dos alunos de P nem da própria aluna (0 e 0)'
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
select count(*) from public.treinos_parecidos('00000000-0000-0000-0000-000000000002');
select count(*) from public.treinos_parecidos('00000000-0000-0000-0000-000000000003');

\echo '== P registra uma troca no treino da Ana'
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
insert into public.exercise_swaps (organization_id, coach_id, student_id, from_name, to_name)
 values (:'org','00000000-0000-0000-0000-00000000000a','00000000-0000-0000-0000-000000000001','Agachamento livre','Agachamento no Smith');
select count(*) as trocas_de_p from public.exercise_swaps;
\echo '== P não grava troca em nome da nutri (erro esperado)'
insert into public.exercise_swaps (organization_id, coach_id, student_id, from_name, to_name)
 values (:'org','00000000-0000-0000-0000-00000000000b','00000000-0000-0000-0000-000000000001','A','B');
\echo '== P não edita troca (erro esperado)'
update public.exercise_swaps set to_name = 'X';
\echo '== nutri não registra troca de treino (erro esperado)'
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
insert into public.exercise_swaps (organization_id, coach_id, student_id, from_name, to_name)
 values (:'org','00000000-0000-0000-0000-00000000000b','00000000-0000-0000-0000-000000000001','A','B');
\echo '== Q não vê as trocas de P (0) e não grava para a Ana (erro esperado)'
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
select count(*) from public.exercise_swaps;
insert into public.exercise_swaps (organization_id, coach_id, student_id, from_name, to_name)
 values (:'org','00000000-0000-0000-0000-00000000000c','00000000-0000-0000-0000-000000000001','A','B');

\echo '== P cria uma regra, desliga (1 linha) e não muda o texto (erro esperado)'
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
insert into public.agent_rules (user_id, from_name, to_name)
 values ('00000000-0000-0000-0000-00000000000a','Agachamento livre','Agachamento no Smith') returning status;
update public.agent_rules set status = 'desligada' returning status;
update public.agent_rules set to_name = 'Outro';
\echo '== status inválido (erro esperado)'
update public.agent_rules set status = 'qualquer';
\echo '== nutri não cria regra de treino (erro esperado)'
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
insert into public.agent_rules (user_id, from_name, to_name) values ('00000000-0000-0000-0000-00000000000b','A','B');
\echo '== Q não vê, não muda nem apaga a regra de P (0, 0 e 0)'
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
select count(*) from public.agent_rules;
update public.agent_rules set status = 'ativa';
delete from public.agent_rules;
\echo '== Q não cria regra em nome de P (erro esperado)'
insert into public.agent_rules (user_id, from_name, to_name) values ('00000000-0000-0000-0000-00000000000a','A','B');
\echo '== P apaga a própria regra (1)'
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
with d as (delete from public.agent_rules returning 1) select count(*) from d;

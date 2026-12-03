-- Treino parecido como base: o personal começa o treino de um aluno a partir
-- de um treino que ele mesmo já aprovou para outro aluno parecido, e a IA só
-- devolve as mudanças. O app também aprende com as trocas que ele repete.

-- Origem e mudanças do rascunho.
--   base_student_id: o rascunho veio do treino deste aluno (só o personal vê).
--   draft_origin: o rascunho como saiu da IA, do modelo ou da base. Na aprovação
--     o app compara com o que foi enviado para achar as trocas do personal.
--   agent_changes: a lista de mudanças que a IA fez na última vez (com o motivo).
alter table public.plans
  add column base_student_id uuid references public.profiles (id) on delete set null,
  add column draft_origin jsonb,
  add column agent_changes jsonb;

create index plans_base_student_idx on public.plans (base_student_id) where base_student_id is not null;

grant update (base_student_id, draft_origin, agent_changes) on public.plans to authenticated;

-- Treinos que quem chama aprovou para outros alunos da mesma assessoria, com o
-- perfil da anamnese de cada um, para o app calcular o quanto parecem com o aluno.
-- Só devolve algo se quem chama pode montar o treino deste aluno.
create function public.treinos_parecidos(student uuid)
returns table (
  student_id uuid,
  full_name text,
  content jsonb,
  published_at timestamptz,
  goal text,
  experience text,
  training_days int,
  training_place text,
  session_minutes int
)
language sql stable security definer set search_path = '' as $$
  select p.student_id, pr.full_name, p.published, p.published_at,
         a.goal::text, a.experience::text, a.training_days, a.training_place::text, a.session_minutes
  from public.plans p
  join public.profiles pr on pr.id = p.student_id
  left join public.anamneses a on a.student_id = p.student_id and a.organization_id = p.organization_id
  where p.kind = 'treino'
    and p.published is not null
    and p.published_by = (select auth.uid())
    and p.student_id <> student
    -- O aluno da base continua na assessoria.
    and exists (
      select 1 from public.memberships m
      where m.organization_id = p.organization_id and m.user_id = p.student_id and m.role = 'aluno'
    )
    -- Quem chama monta o treino do aluno nesta mesma assessoria.
    and public.can_manage_plan(p.organization_id, student, 'treino')
  order by p.published_at desc
  limit 200;
$$;

revoke execute on function public.treinos_parecidos(uuid) from public, anon;
grant execute on function public.treinos_parecidos(uuid) to authenticated;

-- Trocas de exercício que o personal fez entre o rascunho e o treino enviado.
create table public.exercise_swaps (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  coach_id uuid not null references public.profiles (id) on delete cascade,
  student_id uuid not null references public.profiles (id) on delete cascade,
  from_name text not null check (char_length(from_name) between 1 and 200),
  to_name text not null check (char_length(to_name) between 1 and 200),
  created_at timestamptz not null default now()
);

create index exercise_swaps_coach_idx on public.exercise_swaps (coach_id, created_at desc);
create index exercise_swaps_org_idx on public.exercise_swaps (organization_id);
create index exercise_swaps_student_idx on public.exercise_swaps (student_id);

alter table public.exercise_swaps enable row level security;

-- Cada personal só vê e grava as próprias trocas, de alunos cujo treino ele monta.
create policy "ver as próprias trocas" on public.exercise_swaps
  for select to authenticated using (coach_id = (select auth.uid()));

create policy "registrar as próprias trocas" on public.exercise_swaps
  for insert to authenticated with check (
    coach_id = (select auth.uid()) and public.can_manage_plan(organization_id, student_id, 'treino')
  );

revoke update, delete on public.exercise_swaps from authenticated, anon;

-- Regras aprendidas: "usar X no lugar de Y". Ativas vão para o agente junto com
-- as instruções. Recusada ("foi caso a caso") só serve para não perguntar de novo.
create table public.agent_rules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind public.plan_kind not null default 'treino',
  from_name text not null check (char_length(from_name) between 1 and 200),
  to_name text not null check (char_length(to_name) between 1 and 200),
  status text not null default 'ativa' check (status in ('ativa', 'desligada', 'recusada')),
  created_at timestamptz not null default now(),
  unique (user_id, kind, from_name, to_name)
);

alter table public.agent_rules enable row level security;

create policy "ver as próprias regras" on public.agent_rules
  for select to authenticated using (user_id = (select auth.uid()));

create policy "criar as próprias regras" on public.agent_rules
  for insert to authenticated with check (user_id = (select auth.uid()) and public.can_instruct(kind));

create policy "mudar as próprias regras" on public.agent_rules
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "apagar as próprias regras" on public.agent_rules
  for delete to authenticated using (user_id = (select auth.uid()));

revoke update on public.agent_rules from authenticated, anon;
grant update (status) on public.agent_rules to authenticated;

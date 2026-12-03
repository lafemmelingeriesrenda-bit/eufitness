-- Eu Fitness · Gestão do personal: cobrança, pagamentos, gastos e agenda.
-- Rode depois das migrações anteriores.
--
-- Quem mexe em quê:
--   ajustes de cobrança, planos de cobrança e gastos: o administrador da assessoria;
--   plano, pagamentos e horários de um aluno: o personal com vínculo ativo com ele, ou o admin;
--   o aluno vê o próprio plano, os próprios pagamentos e as próprias aulas, e pode avisar que não vai.
-- O nutricionista não entra na cobrança por enquanto.

-- ---------------------------------------------------------------------------
-- Permissão: quem gerencia a cobrança e a agenda de um aluno
-- ---------------------------------------------------------------------------
create or replace function public.can_manage_billing(org uuid, student uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_admin(org) or exists (
    select 1 from public.coach_students cs
    join public.memberships m on m.organization_id = cs.organization_id and m.user_id = cs.professional_id
    where cs.organization_id = org and cs.student_id = student and cs.status = 'ativo'
      and cs.professional_id = (select auth.uid()) and m.role = 'personal'
  );
$$;

-- O aluno precisa ser da assessoria para ter plano, pagamento ou horário.
create or replace function public.is_student_of(org uuid, student uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.memberships m
    where m.organization_id = org and m.user_id = student and m.role = 'aluno'
  );
$$;

-- ---------------------------------------------------------------------------
-- Ajustes de cobrança da assessoria (um por assessoria)
-- ---------------------------------------------------------------------------
create table public.billing_settings (
  organization_id uuid primary key references public.organizations (id) on delete cascade,
  pix_key text check (length(pix_key) <= 120),
  -- Variáveis: {nome}, {vencimento}, {valor}, {pix}, {meu_nome}
  charge_message text check (length(charge_message) <= 600),
  fixed_cost numeric(10, 2) not null default 0 check (fixed_cost >= 0),
  updated_at timestamptz not null default now()
);

alter table public.billing_settings enable row level security;

-- O nutricionista não vê: aqui está o custo fixo da assessoria.
create policy "personais veem os ajustes" on public.billing_settings
  for select to authenticated using (
    public.is_admin(organization_id) or exists (
      select 1 from public.memberships m
      where m.organization_id = billing_settings.organization_id
        and m.user_id = (select auth.uid()) and m.role = 'personal'
    )
  );
create policy "admin cria os ajustes" on public.billing_settings
  for insert to authenticated with check (public.is_admin(organization_id));
create policy "admin edita os ajustes" on public.billing_settings
  for update to authenticated using (public.is_admin(organization_id)) with check (public.is_admin(organization_id));

create trigger billing_settings_touch before update on public.billing_settings
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Planos de cobrança (Mensal 30 dias, Trimestral 90…). days = 0 é avulso.
-- ---------------------------------------------------------------------------
create table public.billing_plans (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 30),
  days integer not null check (days between 0 and 3650),
  created_at timestamptz not null default now(),
  unique (organization_id, name)
);

alter table public.billing_plans enable row level security;

create policy "membros veem os planos de cobrança" on public.billing_plans
  for select to authenticated using (public.is_member(organization_id));
create policy "admin cria plano de cobrança" on public.billing_plans
  for insert to authenticated with check (public.is_admin(organization_id));
create policy "admin edita plano de cobrança" on public.billing_plans
  for update to authenticated using (public.is_admin(organization_id)) with check (public.is_admin(organization_id));
create policy "admin apaga plano de cobrança" on public.billing_plans
  for delete to authenticated using (public.is_admin(organization_id));

-- Toda assessoria nova já nasce com os planos mais comuns.
create or replace function public.seed_billing_plans()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.billing_plans (organization_id, name, days)
  values (new.id, 'Mensal', 30), (new.id, 'Trimestral', 90), (new.id, 'Semestral', 180), (new.id, 'Avulso', 0);
  return new;
end;
$$;

create trigger organizations_seed_billing_plans after insert on public.organizations
  for each row execute function public.seed_billing_plans();

-- E as que já existem também.
insert into public.billing_plans (organization_id, name, days)
select o.id, p.name, p.days
from public.organizations o
cross join (values ('Mensal', 30), ('Trimestral', 90), ('Semestral', 180), ('Avulso', 0)) as p (name, days)
on conflict (organization_id, name) do nothing;

-- ---------------------------------------------------------------------------
-- Plano de cobrança de cada aluno
-- ---------------------------------------------------------------------------
create table public.student_billing (
  organization_id uuid not null references public.organizations (id) on delete cascade,
  student_id uuid not null references public.profiles (id) on delete cascade,
  plan_id uuid references public.billing_plans (id) on delete set null,
  amount numeric(10, 2) not null default 0 check (amount >= 0),
  method text check (length(method) <= 30),
  notes text check (length(notes) <= 500),
  updated_at timestamptz not null default now(),
  primary key (organization_id, student_id)
);
create index student_billing_student_idx on public.student_billing (student_id);
create index student_billing_plan_idx on public.student_billing (plan_id);

alter table public.student_billing enable row level security;

create policy "ver plano de cobrança do aluno" on public.student_billing
  for select to authenticated using (public.can_see_student(organization_id, student_id));
create policy "quem gerencia define o plano" on public.student_billing
  for insert to authenticated with check (
    public.can_manage_billing(organization_id, student_id) and public.is_student_of(organization_id, student_id)
  );
create policy "quem gerencia edita o plano" on public.student_billing
  for update to authenticated
  using (public.can_manage_billing(organization_id, student_id))
  with check (public.can_manage_billing(organization_id, student_id));

create trigger student_billing_touch before update on public.student_billing
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Pagamentos recebidos
-- ---------------------------------------------------------------------------
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  -- Se a conta do aluno for apagada, o pagamento continua no financeiro.
  student_id uuid references public.profiles (id) on delete set null,
  paid_on date not null,
  amount numeric(10, 2) not null check (amount > 0),
  method text check (length(method) <= 30),
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
create index payments_org_idx on public.payments (organization_id, paid_on desc);
create index payments_student_idx on public.payments (student_id, paid_on desc);
create index payments_created_by_idx on public.payments (created_by);

-- Data no futuro bagunça o vencimento: não deixa salvar (um dia de folga por fuso).
create or replace function public.check_paid_on()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.paid_on > current_date + 1 then
    raise exception 'A data do pagamento não pode ser no futuro';
  end if;
  return new;
end;
$$;

create trigger payments_check_paid_on before insert or update on public.payments
  for each row execute function public.check_paid_on();

alter table public.payments enable row level security;

create policy "ver pagamentos" on public.payments
  for select to authenticated using (
    public.is_admin(organization_id)
    or (student_id is not null and public.can_see_student(organization_id, student_id))
  );
create policy "quem gerencia registra pagamento" on public.payments
  for insert to authenticated with check (
    student_id is not null
    and public.can_manage_billing(organization_id, student_id)
    and public.is_student_of(organization_id, student_id)
  );
create policy "quem gerencia edita pagamento" on public.payments
  for update to authenticated
  using (public.is_admin(organization_id) or (student_id is not null and public.can_manage_billing(organization_id, student_id)))
  with check (public.is_admin(organization_id) or (student_id is not null and public.can_manage_billing(organization_id, student_id)));
create policy "quem gerencia apaga pagamento" on public.payments
  for delete to authenticated using (
    public.is_admin(organization_id) or (student_id is not null and public.can_manage_billing(organization_id, student_id))
  );

revoke update on public.payments from authenticated, anon;
grant update (paid_on, amount, method) on public.payments to authenticated;

-- ---------------------------------------------------------------------------
-- Gastos variáveis da assessoria (o custo fixo fica em billing_settings)
-- ---------------------------------------------------------------------------
create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  spent_on date not null,
  description text not null check (length(trim(description)) between 1 and 60),
  amount numeric(10, 2) not null check (amount > 0),
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
create index expenses_org_idx on public.expenses (organization_id, spent_on desc);
create index expenses_created_by_idx on public.expenses (created_by);

alter table public.expenses enable row level security;

create policy "admin vê gastos" on public.expenses
  for select to authenticated using (public.is_admin(organization_id));
create policy "admin lança gasto" on public.expenses
  for insert to authenticated with check (public.is_admin(organization_id));
create policy "admin edita gasto" on public.expenses
  for update to authenticated using (public.is_admin(organization_id)) with check (public.is_admin(organization_id));
create policy "admin apaga gasto" on public.expenses
  for delete to authenticated using (public.is_admin(organization_id));

-- ---------------------------------------------------------------------------
-- Agenda: horários fixos da semana, desmarcações de um dia e aulas extras
-- ---------------------------------------------------------------------------
create table public.schedule_slots (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  professional_id uuid not null references public.profiles (id) on delete cascade,
  student_id uuid not null references public.profiles (id) on delete cascade,
  weekday smallint not null check (weekday between 0 and 6), -- 0 = domingo
  starts_at time not null,
  created_at timestamptz not null default now()
);
create index schedule_slots_prof_idx on public.schedule_slots (professional_id, weekday, starts_at);
create index schedule_slots_student_idx on public.schedule_slots (student_id);
create index schedule_slots_org_idx on public.schedule_slots (organization_id);

alter table public.schedule_slots enable row level security;

create policy "ver horários" on public.schedule_slots
  for select to authenticated using (
    professional_id = (select auth.uid()) or public.can_see_student(organization_id, student_id)
  );
create policy "personal marca horário" on public.schedule_slots
  for insert to authenticated with check (
    professional_id = (select auth.uid())
    and public.can_manage_billing(organization_id, student_id)
    and public.is_student_of(organization_id, student_id)
  );
create policy "personal muda horário" on public.schedule_slots
  for update to authenticated
  using (professional_id = (select auth.uid()) or public.is_admin(organization_id))
  with check (public.can_manage_billing(organization_id, student_id));
create policy "personal remove horário" on public.schedule_slots
  for delete to authenticated using (professional_id = (select auth.uid()) or public.is_admin(organization_id));

revoke update on public.schedule_slots from authenticated, anon;
grant update (weekday, starts_at, student_id) on public.schedule_slots to authenticated;

-- Aula de um horário fixo desmarcada só naquele dia.
create table public.slot_exceptions (
  slot_id uuid not null references public.schedule_slots (id) on delete cascade,
  on_date date not null,
  reason text check (length(reason) <= 120),
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  primary key (slot_id, on_date)
);
create index slot_exceptions_created_by_idx on public.slot_exceptions (created_by);

-- Quem pode desmarcar: o personal do horário, o admin ou o próprio aluno.
create or replace function public.can_cancel_slot(slot uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.schedule_slots s
    where s.id = slot and (
      s.professional_id = (select auth.uid())
      or s.student_id = (select auth.uid())
      or public.is_admin(s.organization_id)
    )
  );
$$;

alter table public.slot_exceptions enable row level security;

create policy "ver desmarcações" on public.slot_exceptions
  for select to authenticated using (public.can_cancel_slot(slot_id));
create policy "desmarcar aula" on public.slot_exceptions
  for insert to authenticated with check (public.can_cancel_slot(slot_id));
create policy "desfazer desmarcação" on public.slot_exceptions
  for delete to authenticated using (public.can_cancel_slot(slot_id));

-- Aula num dia só: reposição ou aula avulsa.
create table public.extra_sessions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  professional_id uuid not null references public.profiles (id) on delete cascade,
  student_id uuid not null references public.profiles (id) on delete cascade,
  on_date date not null,
  starts_at time not null,
  kind text not null default 'reposicao' check (kind in ('reposicao', 'avulsa')),
  created_at timestamptz not null default now()
);
create index extra_sessions_prof_idx on public.extra_sessions (professional_id, on_date);
create index extra_sessions_student_idx on public.extra_sessions (student_id, on_date);
create index extra_sessions_org_idx on public.extra_sessions (organization_id);

alter table public.extra_sessions enable row level security;

create policy "ver aulas extras" on public.extra_sessions
  for select to authenticated using (
    professional_id = (select auth.uid()) or public.can_see_student(organization_id, student_id)
  );
create policy "personal marca aula extra" on public.extra_sessions
  for insert to authenticated with check (
    professional_id = (select auth.uid())
    and public.can_manage_billing(organization_id, student_id)
    and public.is_student_of(organization_id, student_id)
  );
create policy "personal remove aula extra" on public.extra_sessions
  for delete to authenticated using (professional_id = (select auth.uid()) or public.is_admin(organization_id));

-- ---------------------------------------------------------------------------
-- O que o aluno vê da cobrança: plano, valor, último pagamento e chave Pix.
-- (O aluno não lê billing_settings, que tem o custo fixo da assessoria.)
-- ---------------------------------------------------------------------------
create or replace function public.my_billing()
returns table (
  plan_name text,
  plan_days integer,
  amount numeric,
  method text,
  last_paid_on date,
  pix_key text,
  organization_name text
)
language sql stable security definer set search_path = '' as $$
  select bp.name, bp.days, sb.amount, sb.method,
    (select max(p.paid_on) from public.payments p
      where p.student_id = sb.student_id and p.organization_id = sb.organization_id and p.paid_on <= current_date),
    bs.pix_key, o.name
  from public.student_billing sb
  join public.organizations o on o.id = sb.organization_id
  left join public.billing_plans bp on bp.id = sb.plan_id
  left join public.billing_settings bs on bs.organization_id = sb.organization_id
  where sb.student_id = (select auth.uid());
$$;

revoke execute on function public.can_manage_billing(uuid, uuid) from public, anon;
revoke execute on function public.is_student_of(uuid, uuid) from public, anon;
revoke execute on function public.can_cancel_slot(uuid) from public, anon;
revoke execute on function public.my_billing() from public, anon;
revoke execute on function public.seed_billing_plans() from public, anon, authenticated;
revoke execute on function public.check_paid_on() from public, anon, authenticated;
grant execute on function public.can_manage_billing(uuid, uuid) to authenticated;
grant execute on function public.is_student_of(uuid, uuid) to authenticated;
grant execute on function public.can_cancel_slot(uuid) to authenticated;
grant execute on function public.my_billing() to authenticated;

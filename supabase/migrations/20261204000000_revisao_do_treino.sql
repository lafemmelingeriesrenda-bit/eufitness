-- Revisão do treino: o plano aprovado ganha início e data de revisão.
-- O personal escolhe ao aprovar ("revisar em 4 semanas") e pode adiar depois.
-- Os planos já publicados ficam sem data até a próxima aprovação.

alter table public.plans
  add column starts_on date,
  add column review_on date,
  add constraint plans_revisao_depois_do_inicio check (review_on is null or starts_on is null or review_on > starts_on);

create index plans_review_idx on public.plans (organization_id, review_on) where review_on is not null;

-- "Mais 1 semana": quem gerencia o plano muda só a data de revisão (o RLS de update já confere quem pode).
grant update (review_on) on public.plans to authenticated;

-- Aprovar agora recebe o início e a data de revisão (opcionais: a dieta não usa).
drop function public.approve_plan(uuid, public.plan_kind);

create function public.approve_plan(student uuid, k public.plan_kind, starts date default null, review date default null)
returns timestamptz language plpgsql security definer set search_path = '' as $$
declare
  p public.plans%rowtype;
  inicio date := coalesce(starts, (now() at time zone 'America/Sao_Paulo')::date);
begin
  select * into p from public.plans where student_id = student and kind = k for update;
  if not found or p.draft is null then
    raise exception 'Não há rascunho para aprovar';
  end if;
  if not public.can_manage_plan(p.organization_id, student, k) then
    raise exception 'Você não pode aprovar este plano';
  end if;
  if review is not null and review <= inicio then
    raise exception 'A revisão precisa ser depois do início';
  end if;

  update public.plans
  set published = p.draft, published_at = now(), published_by = (select auth.uid()),
      starts_on = case when review is null and starts is null then null else inicio end,
      review_on = review
  where student_id = student and kind = k;
  return now();
end;
$$;

revoke execute on function public.approve_plan(uuid, public.plan_kind, date, date) from public, anon;
grant execute on function public.approve_plan(uuid, public.plan_kind, date, date) to authenticated;

-- O aluno também vê o início e a próxima revisão.
drop function public.my_plans();

create function public.my_plans()
returns table (kind public.plan_kind, content jsonb, published_at timestamptz, published_by_name text, starts_on date, review_on date)
language sql stable security definer set search_path = '' as $$
  select p.kind, p.published, p.published_at, pr.full_name, p.starts_on, p.review_on
  from public.plans p
  left join public.profiles pr on pr.id = p.published_by
  where p.student_id = (select auth.uid()) and p.published is not null;
$$;

revoke execute on function public.my_plans() from public, anon;
grant execute on function public.my_plans() to authenticated;

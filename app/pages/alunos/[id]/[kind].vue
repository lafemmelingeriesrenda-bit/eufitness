<script setup lang="ts">
import type { Database, Json } from '~/types/database.types'

// Revisão do plano: o agente gera o rascunho, o profissional edita e aprova.
// Treino é do personal, dieta é da nutri; o outro profissional só lê.
definePageMeta({
  roles: ['personal', 'nutri'],
  middleware: 'role',
  validate: (route) => ['treino', 'dieta'].includes(route.params.kind as string),
})

const supabase = useSupabaseClient<Database>()
const user = useSupabaseUser()
const { me } = useMe()
const route = useRoute()
const studentId = route.params.id as string
const kind = route.params.kind as PlanKind
const orgId = me.value!.current!.organization_id

const { data, refresh } = await useAsyncData(`plano-${studentId}-${kind}`, async () => {
  const [profile, anamnese, plan, canManage] = await Promise.all([
    supabase.from('profiles').select('full_name').eq('id', studentId).maybeSingle(),
    supabase.from('anamneses').select('submitted_at, goal, experience, training_days, training_place').eq('student_id', studentId).maybeSingle(),
    supabase.from('plans').select('*').eq('student_id', studentId).eq('kind', kind).maybeSingle(),
    supabase.rpc('can_manage_plan', { org: orgId, student: studentId, k: kind }),
  ])
  const a = anamnese.data
  // De qual modelo o rascunho veio (o nome pode ter mudado ou o modelo ter sido apagado).
  const modelo = plan.data?.template_id
    ? (await supabase.from('plan_templates').select('name').eq('id', plan.data.template_id).maybeSingle()).data
    : null
  // Treinos concluídos desde o início do treino aprovado (para o resumo da revisão).
  const logsCiclo = kind === 'treino' && plan.data?.published && plan.data.starts_on
    ? (await supabase.from('workout_logs').select('exercises, started_at')
        .eq('student_id', studentId).not('finished_at', 'is', null)
        .gte('started_at', plan.data.starts_on).order('started_at')).data ?? []
    : []
  return {
    name: profile.data?.full_name ?? '',
    anamneseSent: !!a?.submitted_at,
    perfil: a?.submitted_at
      ? { goal: a.goal, experience: a.experience, training_days: a.training_days, training_place: a.training_place } as PerfilAluno
      : null,
    modeloNome: modelo?.name ?? null,
    plan: plan.data,
    logsCiclo: logsCiclo as unknown as { exercises: ExercicioFeito[]; started_at: string }[],
    canManage: canManage.data === true,
  }
})

// Revisão do treino aprovado: validade, resumo do ciclo e adiar.
const hoje = hojeIso()
const revisao = computed(() => (kind === 'treino' && data.value?.plan?.published_at ? situacaoTreino(data.value.plan, hoje) : null))
const semanasCiclo = computed(() => semanasDoPlano(data.value?.plan?.starts_on ?? null, data.value?.plan?.review_on ?? null, hoje))
const resumo = computed(() => {
  const p = data.value?.plan
  if (!revisao.value || !p?.starts_on || !semanasCiclo.value?.comecou) return null
  const dias = (p.published as unknown as Treino | null)?.dias.length ?? 0
  // Proporcional aos dias que passaram (no 2º dia de um ABC, espera ~1 treino, não 3).
  const semanasPassadas = Math.min(semanasCiclo.value.total, diferencaDias(hoje, p.starts_on) / 7)
  return resumoCiclo(data.value!.logsCiclo, dias, semanasPassadas)
})
const mostrarAprovar = ref(false)
const { mostrar: avisar } = useAviso()

async function mudarRevisao(nova: string | null) {
  const { error: e } = await supabase.from('plans').update({ review_on: nova }).eq('student_id', studentId).eq('kind', kind)
  if (e) throw e
  await refresh()
}

async function adiarRevisao() {
  const antes = data.value?.plan?.review_on
  if (!antes) return
  const nova = somaDias(antes, 7)
  try {
    await mudarRevisao(nova)
    avisar(`Revisão passou para ${dataCurta(nova)}`, () => mudarRevisao(antes))
  } catch (e) {
    avisar(friendlyError(e))
  }
}

/** Pede à IA o treino novo, com o resumo do ciclo no pedido. */
async function prepararTreinoNovo() {
  extra.value = pedidoRevisao(firstName.value, semanasEntre(data.value?.plan?.starts_on, data.value?.plan?.review_on), resumo.value)
  await generate('atualizar')
}

/** Leva ao "Pedir à IA" com o pedido da revisão escrito, para o personal ajustar antes. */
function revisarAgora() {
  extra.value = pedidoRevisao(firstName.value, semanasEntre(data.value?.plan?.starts_on, data.value?.plan?.review_on), resumo.value)
  nextTick(() => {
    const el = document.getElementById('pedido-ia') as HTMLTextAreaElement | null
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    el?.focus({ preventScroll: true })
  })
}

const schema = kind === 'treino' ? treinoSchema : dietaSchema
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v))

const draft = ref<PlanContent | null>(data.value?.plan?.draft ? clone(data.value.plan.draft as PlanContent) : null)
const saved = ref(JSON.stringify(draft.value))
const dirty = computed(() => JSON.stringify(draft.value) !== saved.value)
const pendingApproval = computed(() => {
  const p = data.value?.plan
  return !!p?.draft && (!p.published_at || (p.draft_updated_at ?? '') > p.published_at || dirty.value)
})

const generating = ref(false)
/** Pedido só para este aluno, enviado ao agente junto com as instruções gerais. */
const extra = ref('')
/** O que o agente está fazendo agora (para o texto de espera). */
const operacao = ref<'criar' | 'atualizar'>('criar')
const busy = ref(false)
const error = ref('')
const notice = ref('')

const firstName = computed(() => data.value?.name.split(' ')[0] || 'o aluno')
const owner = kind === 'treino' ? 'personal' : 'nutricionista'

/**
 * criar: a IA monta do zero a partir da anamnese.
 * atualizar: a IA parte do plano atual e muda só o que o pedido diz.
 */
async function generate(op: 'criar' | 'atualizar' = 'criar') {
  error.value = ''
  notice.value = ''
  if (op === 'atualizar') {
    if (!extra.value.trim()) {
      error.value = 'Escreva o que a IA deve ajustar.'
      return
    }
    // As edições ainda não salvas também contam: salva antes de pedir o ajuste.
    if (dirty.value && !(await save())) return
  } else if (draft.value && !confirm('Montar do zero substitui o rascunho atual, inclusive as suas edições. Continuar?')) {
    return
  }
  operacao.value = op
  generating.value = true
  try {
    const res = await $fetch<{ draft: PlanContent }>('/api/planos/gerar', {
      method: 'POST',
      body: { studentId, kind, operacao: op, extra: extra.value.trim() || undefined },
    })
    draft.value = clone(res.draft)
    saved.value = JSON.stringify(draft.value)
    await refresh()
    extra.value = ''
    notice.value = op === 'atualizar'
      ? 'Ajuste pronto. Confira as mudanças e aprove para o aluno receber.'
      : 'Rascunho pronto. Revise, ajuste o que precisar e aprove.'
  } catch (e: unknown) {
    const err = e as { data?: { statusMessage?: string; message?: string }; statusMessage?: string }
    error.value = err.data?.statusMessage || err.data?.message || err.statusMessage || 'Não deu para gerar agora. Tente de novo.'
  } finally {
    generating.value = false
  }
}

// Modelos de treino prontos (só treino).
const usaModelos = kind === 'treino'
const mostrarModelos = ref(false)
const mostrarSalvarModelo = ref(false)
const catalogo = useCatalogo(orgId)

/**
 * Copia o modelo para o rascunho (no banco, pela RPC), liga os exercícios ao
 * catálogo pelo nome e, se pedido, chama a IA para adaptar à anamnese.
 */
async function usarModelo(m: Modelo, adaptar: boolean) {
  mostrarModelos.value = false
  error.value = ''
  notice.value = ''
  busy.value = true
  const { data: content, error: e } = await supabase.rpc('apply_template', { template: m.id, student: studentId })
  busy.value = false
  if (e || !content) {
    error.value = e ? friendlyError(e) : 'Não deu para usar o modelo. Tente de novo.'
    return
  }
  const itens = await catalogo.load().catch(() => [])
  draft.value = ligarAoCatalogo(clone(content as unknown as Treino), itens ?? [])
  saved.value = JSON.stringify(content)
  await refresh()
  // Grava os ids do catálogo encontrados (o rascunho muda só se algum bateu).
  if (dirty.value && !(await save())) return
  if (adaptar && data.value?.anamneseSent) {
    extra.value = pedidoAdaptarModelo(m.name, firstName.value)
    await generate('atualizar')
  } else {
    notice.value = `Modelo "${m.name}" aplicado. Ajuste o que precisar e aprove.`
  }
}

function startBlank() {
  draft.value = kind === 'treino' ? emptyTreino() : emptyDieta()
}

/** Confere o formato e limpa linhas vazias antes de salvar. */
function cleaned(): PlanContent | null {
  const d = clone(draft.value!)
  d.orientacoes = d.orientacoes.map((o) => o.trim()).filter(Boolean)
  if ('dias' in d) {
    for (const dia of d.dias) dia.exercicios = dia.exercicios.filter((ex) => ex.nome.trim())
  } else {
    for (const r of d.refeicoes) r.itens = r.itens.filter((i) => i.alimento.trim())
  }
  const ok = schema.safeParse(d)
  if (!ok.success) {
    error.value = 'Algum campo ficou vazio ou com número inválido. Confira séries, descansos e metas.'
    return null
  }
  return ok.data
}

async function save() {
  error.value = ''
  notice.value = ''
  const content = cleaned()
  if (!content) return false
  busy.value = true
  const fields = {
    draft: content as unknown as Json,
    draft_updated_at: new Date().toISOString(),
    draft_updated_by: user.value!.sub,
  }
  const { error: e } = data.value?.plan
    ? await supabase.from('plans').update(fields).eq('student_id', studentId).eq('kind', kind)
    : await supabase.from('plans').insert({ student_id: studentId, kind, organization_id: orgId, draft_by_agent: false, ...fields })
  busy.value = false
  if (e) {
    error.value = friendlyError(e)
    return false
  }
  draft.value = content
  saved.value = JSON.stringify(content)
  await refresh()
  return true
}

/** Treino: antes de aprovar, escolhe início e revisão. Dieta: aprova direto. */
function pedirAprovacao() {
  if (kind !== 'treino') return approve()
  error.value = ''
  if (!cleaned()) return
  mostrarAprovar.value = true
}

async function approve(inicio?: string, revisaoEm?: string) {
  if (!(await save())) {
    mostrarAprovar.value = false
    return
  }
  busy.value = true
  const { error: e } = await supabase.rpc('approve_plan', { student: studentId, k: kind, ...(revisaoEm ? { starts: inicio, review: revisaoEm } : {}) })
  busy.value = false
  mostrarAprovar.value = false
  if (e) {
    error.value = friendlyError(e)
    return
  }
  await refresh()
  notice.value = `Enviado! ${firstName.value} já pode ver o ${kind === 'treino' ? 'treino' : 'plano alimentar'} no app.${revisaoEm ? ` Revisão em ${dataCurta(revisaoEm)}.` : ''}`
}

onBeforeRouteLeave(() => {
  if (dirty.value && !confirm('Você tem alterações não salvas. Sair mesmo assim?')) return false
})

const treinoDraft = computed({ get: () => draft.value as Treino, set: (v) => (draft.value = v) })
const dietaDraft = computed({ get: () => draft.value as Dieta, set: (v) => (draft.value = v) })
const readOnlyContent = computed(() => (data.value?.plan?.published ?? data.value?.plan?.draft ?? null) as PlanContent | null)
</script>

<template>
  <div class="flex min-h-dvh flex-col">
    <main class="flex flex-1 flex-col gap-[22px] px-5 pt-6 pb-6 lg:mx-auto lg:w-full lg:max-w-[880px] lg:px-0">
      <div class="flex items-center gap-3">
        <NuxtLink :to="`/alunos/${studentId}`" aria-label="Voltar para a ficha" class="flex size-11 shrink-0 items-center justify-center rounded-full border border-line bg-card">
          <AppIcon name="back" :size="22" />
        </NuxtLink>
        <div class="flex min-w-0 flex-col gap-0.5">
          <span class="text-[13px] text-muted">{{ data?.name }}</span>
          <h1 class="font-display text-xl font-semibold">{{ planLabel[kind] }}</h1>
        </div>
      </div>

      <!-- Validade do treino aprovado e o que fazer na revisão. -->
      <section
        v-if="revisao && !generating"
        class="flex flex-col gap-3 rounded-[22px] border bg-card p-4"
        :class="revisao.aRevisar ? 'border-[rgba(255,138,61,0.45)]' : 'border-line'"
      >
        <div class="flex items-start justify-between gap-3">
          <div class="flex min-w-0 flex-col gap-0.5">
            <span class="text-[15px] font-bold">Treino atual</span>
            <span class="text-xs text-muted">Enviado em {{ new Date(data!.plan!.published_at!).toLocaleDateString('pt-BR') }}</span>
          </div>
          <span class="shrink-0 rounded-full px-2.5 py-1 text-xs font-bold" :class="SELO_SITUACAO[revisao.key]">{{ revisao.selo }}</span>
        </div>
        <SemanasTreino :starts-on="data!.plan!.starts_on" :review-on="data!.plan!.review_on" :cor="revisao.aRevisar ? '#FF8A3D' : '#C6F432'" />
        <p class="text-sm font-semibold" :style="{ color: COR_SITUACAO[revisao.key] }">{{ revisao.detalhe }}</p>
        <p v-if="!data!.plan!.review_on" class="text-xs text-muted">Na próxima aprovação você escolhe quando revisar.</p>

        <div v-if="resumo" class="grid grid-cols-3 gap-2">
          <div class="flex flex-col gap-0.5 rounded-[14px] bg-ink p-2.5">
            <span class="font-display text-base font-bold">{{ resumo.feitos }}/{{ Math.max(resumo.esperados, resumo.feitos) }}</span>
            <span class="text-[11px] text-muted">treinos feitos</span>
          </div>
          <div class="flex flex-col gap-0.5 rounded-[14px] bg-ink p-2.5">
            <span class="font-display text-base font-bold text-lime">{{ resumo.subiram.length }}</span>
            <span class="text-[11px] text-muted">cargas subiram</span>
          </div>
          <div class="flex flex-col gap-0.5 rounded-[14px] bg-ink p-2.5">
            <span class="font-display text-base font-bold" :class="resumo.parados.length ? 'text-orange' : ''">{{ resumo.parados.length }}</span>
            <span class="text-[11px] text-muted">{{ resumo.parados.length === 1 ? 'carga parada' : 'cargas paradas' }}</span>
          </div>
        </div>
        <p v-if="resumo?.parados.length" class="text-xs text-muted">Parada: {{ resumo.parados.join(', ') }}.</p>

        <div v-if="data?.canManage && data.plan?.review_on" class="flex flex-wrap gap-2">
          <button type="button" class="btn-ghost min-h-10" @click="adiarRevisao">Mais 1 semana</button>
          <template v-if="data.anamneseSent">
            <button v-if="revisao.aRevisar" type="button" class="flex min-h-10 items-center gap-1.5 rounded-full bg-violet px-3.5 text-sm font-extrabold text-ink" @click="prepararTreinoNovo">
              <AppIcon name="sparkle" :size="16" /> Preparar treino novo
            </button>
            <button type="button" class="min-h-10 px-1 text-sm text-muted underline-offset-4 hover:underline" @click="revisarAgora">Revisar agora</button>
          </template>
        </div>
      </section>

      <!-- Quem não aprova este plano só lê. -->
      <template v-if="!data?.canManage">
        <p class="rounded-[20px] border border-line p-4 text-sm text-muted">
          {{ kind === 'treino' ? 'O treino é montado e aprovado pelo personal do aluno.' : 'A dieta é montada e aprovada pela nutricionista do aluno.' }}
          <template v-if="data?.plan?.published_at"> Esta é a versão enviada em {{ new Date(data.plan.published_at).toLocaleDateString('pt-BR') }}.</template>
          <template v-else-if="readOnlyContent"> Ainda não foi enviado ao aluno; este é o rascunho.</template>
        </p>
        <PlanoTreino v-if="readOnlyContent && kind === 'treino'" :treino="readOnlyContent as Treino" />
        <PlanoDieta v-else-if="readOnlyContent" :dieta="readOnlyContent as Dieta" />
        <p v-else class="text-center text-sm text-muted">Nada montado ainda.</p>
      </template>

      <template v-else>
        <div v-if="!data.anamneseSent && !draft" class="flex flex-col gap-2 rounded-[20px] border border-dashed border-line p-5 text-center">
          <p class="font-semibold">Falta a anamnese</p>
          <p class="text-sm text-muted">O agente precisa das respostas de {{ firstName }} para montar o plano. Você ainda pode montar à mão.</p>
          <div class="flex flex-wrap justify-center gap-2">
            <button v-if="usaModelos" type="button" class="btn-ghost" @click="mostrarModelos = true">Usar um modelo</button>
            <button type="button" class="btn-ghost" @click="startBlank">Montar à mão</button>
          </div>
        </div>

        <section v-else-if="!draft || generating" class="flex flex-col gap-4 rounded-[26px] border border-violet-line bg-violet-deep p-5">
          <span class="flex items-center gap-1.5 text-xs font-bold tracking-[.08em] text-violet-soft uppercase">
            <AppIcon name="sparkle" :size="16" /> Agente
          </span>
          <template v-if="generating">
            <div class="flex items-center gap-3">
              <div class="size-7 shrink-0 animate-spin rounded-full border-4 border-raised border-t-violet" />
              <p class="font-display text-lg leading-tight font-semibold">{{ operacao === 'atualizar' ? 'Ajustando' : 'Montando' }} o {{ kind === 'treino' ? 'treino' : 'plano alimentar' }} de {{ firstName }}…</p>
            </div>
            <p class="text-sm text-muted">Leva de 30 segundos a 2 minutos. Não feche esta tela.</p>
          </template>
          <template v-else>
            <p class="font-display text-xl leading-tight font-semibold">
              O agente monta um rascunho a partir da anamnese de {{ firstName }}
            </p>
            <p class="text-sm text-muted">Você revisa, ajusta o que quiser e aprova. {{ firstName }} só recebe depois da sua aprovação.</p>
            <div class="flex flex-col gap-2">
              <label for="extra" class="text-sm font-semibold text-muted">Algo específico para {{ firstName }}? <span class="font-normal text-faint">(opcional)</span></label>
              <textarea id="extra" v-model="extra" rows="2" maxlength="1000" class="field h-auto bg-ink py-3" :placeholder="kind === 'treino' ? 'Ex.: foco em glúteos; ela só tem 40 minutos às terças' : 'Ex.: almoça no restaurante da empresa durante a semana'" />
              <NuxtLink to="/agente" class="text-xs text-violet-soft underline-offset-4 hover:underline">O agente também segue as suas instruções gerais. Editar →</NuxtLink>
            </div>
            <button type="button" class="btn-primary" @click="generate('criar')">
              <AppIcon name="sparkle" /> Gerar rascunho
            </button>
            <button v-if="usaModelos" type="button" class="btn-ghost justify-center" :disabled="busy" @click="mostrarModelos = true">
              Começar de um modelo pronto
            </button>
            <button type="button" class="self-center py-1 text-sm text-muted underline-offset-4 hover:underline" @click="startBlank">
              Prefiro montar à mão
            </button>
          </template>
        </section>

        <template v-if="draft && !generating">
          <div class="flex flex-wrap items-center gap-2 text-xs">
            <span v-if="data.plan?.draft_by_agent" class="flex items-center gap-1 rounded-full bg-violet-deep px-2.5 py-1 font-semibold text-violet-soft">
              <AppIcon name="sparkle" :size="12" /> Rascunho do agente
            </span>
            <span v-if="data.modeloNome" class="rounded-full border border-line px-2.5 py-1 font-semibold text-muted">
              Do modelo {{ data.modeloNome }}
            </span>
            <span v-if="data.plan?.published_at" class="rounded-full bg-[rgba(198,244,50,0.14)] px-2.5 py-1 font-semibold text-lime">
              Enviado em {{ new Date(data.plan.published_at).toLocaleDateString('pt-BR') }}
            </span>
            <span v-if="pendingApproval" class="rounded-full bg-[rgba(255,138,61,0.16)] px-2.5 py-1 font-semibold text-[#FFB98A]">
              {{ data.plan?.published_at ? 'Alterações ainda não enviadas' : 'Ainda não enviado ao aluno' }}
            </span>
          </div>

          <section v-if="data.anamneseSent" class="flex flex-col gap-3 rounded-[22px] border border-violet-line bg-violet-deep p-4">
            <span class="flex items-center gap-1.5 text-xs font-bold tracking-[.08em] text-violet-soft uppercase">
              <AppIcon name="sparkle" :size="14" /> Pedir à IA
            </span>
            <label for="pedido-ia" class="text-sm font-semibold">
              O que a IA deve ajustar {{ kind === 'treino' ? 'neste treino' : 'nesta dieta' }}?
            </label>
            <textarea
              id="pedido-ia"
              v-model="extra"
              rows="3"
              maxlength="1000"
              class="field h-auto bg-ink py-3"
              :placeholder="kind === 'treino'
                ? 'Ex.: está sentindo dor no ombro, tirar exercícios acima da cabeça; aumentar o volume de glúteos; reduzir para 45 minutos'
                : 'Ex.: trocar o lanche da tarde por algo prático para levar; aumentar a proteína do café da manhã'"
            />
            <div class="flex flex-col gap-2 sm:flex-row">
              <button type="button" class="btn-primary h-12 text-[15px] sm:w-auto sm:px-6" :disabled="!extra.trim()" @click="generate('atualizar')">
                <AppIcon name="sparkle" :size="18" /> Ajustar {{ kind === 'treino' ? 'este treino' : 'esta dieta' }}
              </button>
              <button type="button" class="btn-ghost h-12 justify-center px-4" @click="generate('criar')">Montar do zero</button>
            </div>
            <p class="text-xs leading-relaxed text-muted">
              <strong class="text-text">Ajustar:</strong> a IA parte {{ kind === 'treino' ? 'do treino atual' : 'da dieta atual' }} e muda só o que você pediu.
              <strong class="text-text">Montar do zero:</strong> ignora o que existe e cria outro a partir da anamnese (o pedido, se houver, também vale).
              Em ambos, {{ firstName }} só recebe depois que você aprovar.
            </p>
          </section>

          <section v-if="draft.alertas_para_profissional.length" class="flex gap-3 rounded-[20px] border border-[rgba(255,138,61,0.35)] bg-[rgba(255,138,61,0.08)] p-4">
            <AppIcon name="alert" class="shrink-0 text-[#FFB98A]" />
            <div class="flex flex-col gap-1.5">
              <span class="text-sm font-semibold text-[#FFB98A]">Confira antes de aprovar</span>
              <ul class="flex list-disc flex-col gap-1 pl-4 text-sm">
                <li v-for="(al, i) in draft.alertas_para_profissional" :key="i">{{ al }}</li>
              </ul>
              <span class="text-xs text-faint">O aluno não vê estes avisos.</span>
            </div>
          </section>

          <EditorTreino v-if="kind === 'treino'" v-model="treinoDraft" />
          <EditorDieta v-else v-model="dietaDraft" />

          <div v-if="usaModelos" class="flex flex-wrap justify-center gap-x-5 gap-y-1 text-sm">
            <button type="button" class="py-1 text-muted underline-offset-4 hover:underline" @click="mostrarModelos = true">Trocar por um modelo</button>
            <button type="button" class="py-1 text-muted underline-offset-4 hover:underline" @click="mostrarSalvarModelo = true">Salvar como modelo</button>
          </div>
        </template>
      </template>
    </main>

    <footer v-if="data?.canManage && draft && !generating" class="sticky bottom-0 flex flex-col gap-2 border-t border-line bg-ink px-5 pt-3 pb-[max(20px,env(safe-area-inset-bottom))] lg:mx-auto lg:w-full lg:max-w-[880px] lg:px-0">
      <p v-if="error" class="text-sm text-danger" role="alert">{{ error }}</p>
      <p v-if="notice" class="text-sm text-lime" role="status">{{ notice }}</p>
      <div class="grid grid-cols-[auto_1fr] gap-2">
        <button type="button" class="btn-ghost h-[58px] rounded-[18px] px-5" :disabled="busy || !dirty" @click="save">Salvar</button>
        <button type="button" class="btn-primary" :disabled="busy || !pendingApproval" @click="pedirAprovacao">
          <AppIcon name="check" /> {{ busy ? 'Enviando…' : `Aprovar e enviar` }}
        </button>
      </div>
      <p class="text-center text-xs text-faint">Ao aprovar, você assina este plano como {{ owner }} de {{ firstName }}.</p>
    </footer>
    <p v-else-if="error" class="px-5 pb-6 text-sm text-danger" role="alert">{{ error }}</p>

    <ModeloSheet
      v-if="mostrarModelos"
      :organization-id="orgId"
      :perfil="data?.perfil ?? null"
      :primeiro-nome="firstName"
      :substitui="!!draft"
      @close="mostrarModelos = false"
      @usar="usarModelo"
    />
    <AprovarTreinoSheet
      v-if="mostrarAprovar"
      :primeiro-nome="firstName"
      :semanas-anteriores="semanasEntre(data?.plan?.starts_on, data?.plan?.review_on)"
      :enviando="busy"
      @close="mostrarAprovar = false"
      @aprovar="approve"
    />
    <SalvarModeloSheet
      v-if="mostrarSalvarModelo && draft"
      :organization-id="orgId"
      :treino="draft as Treino"
      :perfil="data?.perfil ?? null"
      :nome-sugerido="data?.modeloNome ? `${data.modeloNome} (adaptado)` : `Treino de ${firstName}`"
      @close="mostrarSalvarModelo = false"
    />
  </div>
</template>

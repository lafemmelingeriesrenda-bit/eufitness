<script setup lang="ts">
import type { Database } from '~/types/database.types'
import type { Aula } from '~/composables/useAgenda'

definePageMeta({ roles: ['personal'], middleware: 'role' })

const supabase = useSupabaseClient<Database>()
const { me } = useMe()

const orgId = computed(() => me.value!.current!.organization_id)
const isAdmin = computed(() => me.value!.current!.is_admin)
const showInvite = ref(false)
const linkError = ref('')

const { data, refresh } = await useAsyncData('painel-personal', async () => {
  const [members, links, invites, anamneses] = await Promise.all([
    supabase
      .from('memberships')
      .select('user_id, role, registry, created_at, profile:profiles(full_name, phone)')
      .eq('organization_id', orgId.value)
      .order('created_at', { ascending: false }),
    supabase.from('coach_students').select('*').eq('organization_id', orgId.value),
    supabase
      .from('invites')
      .select('id, role, name, code, expires_at')
      .eq('organization_id', orgId.value)
      .is('accepted_at', null)
      .gt('expires_at', new Date().toISOString())
      .order('created_at', { ascending: false }),
    supabase.from('anamneses').select('student_id, step, submitted_at').eq('organization_id', orgId.value),
  ])
  return {
    members: members.data ?? [],
    links: links.data ?? [],
    invites: invites.data ?? [],
    anamneses: anamneses.data ?? [],
  }
})

// Gestão: aulas de hoje e quem cobrar.
const { carregar: carregarCobranca, cobrar } = useCobranca()
const { carregar: carregarAgenda, desmarcar, remarcar } = useAgenda()
const { mostrar } = useAviso()
const hoje = hojeIso()

const { data: gestao, refresh: refreshGestao } = await useAsyncData('painel-gestao', async () => {
  const [cobranca, agenda] = await Promise.all([carregarCobranca(), carregarAgenda(hoje, hoje)])
  return { ...cobranca, aulas: agenda.aulas }
})

const alunoCobranca = (id: string) => gestao.value?.alunos.find((a) => a.id === id)
const ativosCobranca = computed(() => (gestao.value?.alunos ?? []).filter((a) => a.status === 'ativo'))
const aCobrar = computed(() => ativosCobranca.value.filter((a) => a.situacao.key === 'bad').sort((a, b) => (a.situacao.dias ?? -999) - (b.situacao.dias ?? -999)))
const vencendo = computed(() => ativosCobranca.value.filter((a) => a.situacao.key === 'warn').sort((a, b) => (a.situacao.dias ?? 0) - (b.situacao.dias ?? 0)))
const emAberto = computed(() => aCobrar.value.reduce((t, a) => t + a.valor, 0))
const recebidoMes = computed(() => (gestao.value?.pagamentos ?? []).filter((p) => p.paid_on.slice(0, 7) === hoje.slice(0, 7)).reduce((t, p) => t + Number(p.amount), 0))
const aulasHoje = computed(() => gestao.value?.aulas ?? [])
const aulasAtivas = computed(() => aulasHoje.value.filter((a) => !a.desmarcada).length)
const agora = ref(agoraHM())
const proximaAula = computed(() => aulasHoje.value.find((a) => !a.desmarcada && a.hora >= agora.value) ?? null)

const pagando = ref<ReturnType<typeof alunoCobranca> | null>(null)

// Revisão do treino: quem passou da data, revisa nos próximos dias ou ainda não tem treino.
const { data: treinos, refresh: refreshTreinos } = await useAsyncData('painel-treinos', async () => {
  const { data } = await supabase
    .from('plans').select('student_id, published_at, starts_on, review_on')
    .eq('organization_id', orgId.value).eq('kind', 'treino')
  return data ?? []
})
const treinoDe = (id: string) => situacaoTreino(treinos.value?.find((p) => p.student_id === id), hoje)
const anamnesePronta = (id: string) => !!data.value?.anamneses.find((x) => x.student_id === id)?.submitted_at
const aRevisar = computed(() => ativosCobranca.value
  .map((a) => ({ id: a.id, nome: a.nome, s: treinoDe(a.id) }))
  .filter((x) => x.s.aRevisar)
  .sort((x, y) => (x.s.dias ?? 0) - (y.s.dias ?? 0)))
const semTreino = computed(() => ativosCobranca.value
  .filter((a) => anamnesePronta(a.id) && !treinos.value?.some((p) => p.student_id === a.id && p.published_at))
  .map((a) => ({ id: a.id, nome: a.nome })))

async function mudarRevisao(studentId: string, nova: string) {
  const { error } = await supabase.from('plans').update({ review_on: nova }).eq('student_id', studentId).eq('kind', 'treino')
  if (error) throw error
  await refreshTreinos()
}

async function adiarRevisao(studentId: string, nome: string) {
  const antes = treinos.value?.find((p) => p.student_id === studentId)?.review_on
  if (!antes) return
  const nova = somaDias(antes, 7)
  try {
    await mudarRevisao(studentId, nova)
    mostrar(`Revisão de ${firstName(nome)} passou para ${dataCurta(nova)}`, () => mudarRevisao(studentId, antes))
  } catch (e) {
    mostrar(friendlyError(e))
  }
}

/** Selo do aluno na lista: anamnese enquanto não responde; depois, a situação do treino. */
function seloAluno(studentId: string) {
  if (!anamnesePronta(studentId)) return anamneseTag(studentId)
  const s = treinoDe(studentId)
  return { text: s.selo, cls: SELO_SITUACAO[s.key] }
}

async function desmarcarAula(aula: Aula) {
  try {
    const desfazer = await desmarcar(aula)
    await refreshGestao()
    mostrar(`Aula das ${aula.hora} desmarcada só hoje`, async () => {
      await desfazer()
      await refreshGestao()
    })
  } catch (e) {
    mostrar(friendlyError(e))
  }
}

async function desfazerDesmarcar(aula: Aula) {
  await remarcar(aula)
  await refreshGestao()
}

const nameOf = (id: string) => data.value?.members.find((m) => m.user_id === id)?.profile?.full_name ?? ''
const students = computed(() => (data.value?.members ?? []).filter((m) => m.role === 'aluno'))
const nutris = computed(() => (data.value?.members ?? []).filter((m) => m.role === 'nutri'))
const activeStudents = computed(() => students.value.filter((s) => linksOf(s.user_id).length > 0).length)

function linksOf(studentId: string) {
  return (data.value?.links ?? []).filter((l) => l.student_id === studentId && l.status === 'ativo')
}

function missingNutris(studentId: string) {
  const linked = new Set(linksOf(studentId).map((l) => l.professional_id))
  return nutris.value.filter((n) => !linked.has(n.user_id))
}

async function linkNutri(nutriId: string, studentId: string) {
  linkError.value = ''
  const { error } = await supabase.rpc('link_student', { org: orgId.value, professional: nutriId, student: studentId })
  if (error) linkError.value = friendlyError(error)
  await refresh()
}

async function cancelInvite(id: string) {
  await supabase.from('invites').delete().eq('id', id)
  await refresh()
}

const firstName = (name: string) => name.split(' ')[0]

function anamneseTag(studentId: string) {
  const a = data.value?.anamneses.find((x) => x.student_id === studentId)
  if (a?.submitted_at) return { text: 'Anamnese ok', cls: 'bg-[rgba(198,244,50,0.14)] text-lime' }
  if (a) return { text: `Anamnese ${a.step}/6`, cls: 'bg-[rgba(255,138,61,0.16)] text-[#FFB98A]' }
  return { text: 'Sem anamnese', cls: 'bg-raised text-muted' }
}
</script>

<template>
  <main class="flex flex-col gap-[22px] px-5 pt-6 pb-10 lg:grid lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:items-start lg:gap-x-8 lg:gap-y-6 lg:px-0">
    <AppHeader />
    <PageTitle class="lg:col-span-2" :kicker="me?.current?.organization?.name" title="Painel" />

    <section class="grid grid-cols-2 gap-2.5 lg:col-span-2 lg:grid-cols-4 lg:gap-4">
      <NuxtLink to="/agenda" class="flex flex-col gap-1.5 rounded-[20px] bg-card p-3.5">
        <span class="font-display text-[26px] font-bold">{{ aulasAtivas }}</span>
        <span class="text-xs text-muted">Aulas hoje</span>
      </NuxtLink>
      <a href="#cobrar" class="flex flex-col gap-1.5 rounded-[20px] bg-card p-3.5">
        <span class="font-display text-[22px] leading-[39px] font-bold" :class="emAberto ? 'text-orange' : ''">{{ brl(emAberto, false) }}</span>
        <span class="text-xs text-muted">A receber · {{ aCobrar.length }}</span>
      </a>
      <NuxtLink to="/financeiro" class="flex flex-col gap-1.5 rounded-[20px] bg-card p-3.5">
        <span class="font-display text-[22px] leading-[39px] font-bold text-lime">{{ brl(recebidoMes, false) }}</span>
        <span class="text-xs text-muted">Recebido no mês</span>
      </NuxtLink>
      <a href="#revisar" class="flex flex-col gap-1.5 rounded-[20px] bg-card p-3.5">
        <span class="font-display text-[26px] font-bold" :class="aRevisar.length ? 'text-orange' : ''">{{ aRevisar.length }}</span>
        <span class="text-xs text-muted">Treinos a revisar</span>
      </a>
    </section>

    <section class="flex flex-col gap-3 lg:col-start-1 lg:row-start-3">
      <div class="flex items-center justify-between">
        <h2 class="font-display text-lg font-semibold">Aulas de hoje</h2>
        <NuxtLink to="/agenda" class="text-sm text-muted underline-offset-4 hover:underline">Agenda</NuxtLink>
      </div>
      <div v-if="!aulasHoje.length" class="flex flex-col gap-2 rounded-[20px] border border-dashed border-line p-5 text-center">
        <p class="font-semibold">Nenhuma aula marcada para hoje</p>
        <p class="text-sm text-muted">Monte a semana dos seus alunos na Agenda.</p>
      </div>
      <div
        v-for="aula in aulasHoje"
        :key="aula.tipo + aula.id"
        class="flex items-center gap-3 rounded-[18px] px-3.5 py-3"
        :class="aula === proximaAula ? 'bg-lime text-ink' : aula.desmarcada ? 'border border-line' : 'bg-card'"
      >
        <span class="w-12 shrink-0 font-display text-sm font-bold" :class="aula === proximaAula ? '' : aula.desmarcada || aula.hora < agora ? 'text-faint' : ''">{{ aula.hora }}</span>
        <NuxtLink :to="`/alunos/${aula.alunoId}`" class="flex min-w-0 flex-1 flex-col gap-0.5">
          <span class="truncate text-[15px] font-semibold" :class="aula.desmarcada ? 'text-faint line-through' : ''">{{ nameOf(aula.alunoId) || 'Aluno' }}</span>
          <span class="truncate text-xs" :class="aula === proximaAula ? 'font-semibold opacity-70' : 'text-muted'">
            <template v-if="aula.desmarcada">Desmarcada hoje{{ aula.motivo ? ` · ${aula.motivo}` : '' }}</template>
            <template v-else-if="aula === proximaAula">Próxima aula</template>
            <template v-else-if="aula.extraKind">{{ aula.extraKind === 'reposicao' ? 'Reposição' : 'Aula avulsa' }}</template>
            <template v-else>{{ alunoCobranca(aula.alunoId)?.situacao.detalhe ?? '' }}</template>
          </span>
        </NuxtLink>
        <button v-if="aula.desmarcada" type="button" class="btn-ghost min-h-9 text-xs" @click="desfazerDesmarcar(aula)">Desfazer</button>
        <template v-else>
          <a
            v-if="linkWhatsApp(alunoCobranca(aula.alunoId)?.telefone)"
            :href="linkWhatsApp(alunoCobranca(aula.alunoId)?.telefone)!"
            target="_blank"
            rel="noopener"
            :aria-label="`WhatsApp de ${nameOf(aula.alunoId)}`"
            class="flex size-10 shrink-0 items-center justify-center rounded-full"
            :class="aula === proximaAula ? 'bg-ink/10' : 'border border-line'"
          >
            <AppIcon name="whatsapp" :size="18" />
          </a>
          <button
            type="button"
            class="min-h-9 shrink-0 rounded-full px-3 text-xs font-bold"
            :class="aula === proximaAula ? 'bg-ink/10' : 'border border-line text-muted'"
            :aria-label="`Desmarcar só hoje a aula de ${nameOf(aula.alunoId)} às ${aula.hora}`"
            @click="desmarcarAula(aula)"
          >
            Desmarcar
          </button>
        </template>
      </div>
    </section>

    <section id="cobrar" class="flex flex-col gap-3 lg:col-start-1 lg:row-start-4">
      <div class="flex items-center justify-between">
        <h2 class="font-display text-lg font-semibold">Cobrar hoje</h2>
        <span v-if="emAberto" class="text-sm font-bold text-orange">{{ brl(emAberto, false) }} em aberto</span>
      </div>
      <p v-if="!aCobrar.length" class="rounded-[20px] bg-card p-4 text-sm text-muted">Ninguém para cobrar. Tudo em dia.</p>
      <div v-for="a in [...aCobrar, ...vencendo]" :key="a.id" class="flex items-center gap-3 rounded-[18px] bg-card px-3.5 py-3">
        <NuxtLink :to="`/alunos/${a.id}`" class="flex min-w-0 flex-1 items-center gap-3">
          <span class="flex size-10 shrink-0 items-center justify-center rounded-full border-2 font-display text-xs font-bold" :style="{ borderColor: COR_SITUACAO[a.situacao.key] }">
            {{ a.nome.split(' ').slice(0, 2).map((p) => p[0]).join('').toUpperCase() }}
          </span>
          <span class="flex min-w-0 flex-col gap-0.5">
            <span class="truncate text-[15px] font-semibold">{{ a.nome }}</span>
            <span class="truncate text-xs text-muted">{{ brl(a.valor, false) }} · {{ a.situacao.detalhe }}</span>
          </span>
        </NuxtLink>
        <a
          v-if="cobrar(a, gestao?.ajustes ?? null).link"
          :href="cobrar(a, gestao?.ajustes ?? null).link!"
          target="_blank"
          rel="noopener"
          class="btn-ghost min-h-9 shrink-0 text-xs"
        >
          {{ a.situacao.key === 'bad' ? 'Cobrar' : 'Lembrar' }}
        </a>
        <button type="button" class="min-h-9 shrink-0 rounded-full bg-lime px-3.5 text-xs font-extrabold text-ink" @click="pagando = a">Recebi</button>
      </div>
    </section>

    <section id="revisar" class="flex flex-col gap-3 lg:col-start-1 lg:row-start-5">
      <div class="flex items-center justify-between">
        <h2 class="font-display text-lg font-semibold">Revisar treino</h2>
        <span class="text-sm text-muted">próximos {{ AVISO_REVISAO_DIAS }} dias</span>
      </div>
      <p v-if="!aRevisar.length && !semTreino.length" class="rounded-[20px] bg-card p-4 text-sm text-muted">Nenhum treino para revisar agora.</p>
      <div v-for="r in aRevisar" :key="r.id" class="flex items-center gap-3 rounded-[18px] bg-card px-3.5 py-3">
        <NuxtLink :to="`/alunos/${r.id}/treino`" class="flex min-w-0 flex-1 items-center gap-3">
          <span class="flex size-10 shrink-0 items-center justify-center rounded-[12px]" :class="r.s.key === 'bad' ? 'bg-[rgba(255,92,92,0.14)] text-[#FF9A9A]' : 'bg-[rgba(255,138,61,0.14)] text-orange'">
            <AppIcon name="dumbbell" :size="18" />
          </span>
          <span class="flex min-w-0 flex-col gap-0.5">
            <span class="truncate text-[15px] font-semibold">{{ r.nome }}</span>
            <span class="truncate text-xs font-semibold" :class="r.s.key === 'bad' ? 'text-[#FF9A9A]' : 'text-[#FFB98A]'">{{ r.s.detalhe }}</span>
          </span>
        </NuxtLink>
        <button type="button" class="btn-ghost min-h-9 shrink-0 text-xs" :aria-label="`Adiar a revisão de ${r.nome} em 1 semana`" @click="adiarRevisao(r.id, r.nome)">+1 sem</button>
        <NuxtLink :to="`/alunos/${r.id}/treino`" class="flex min-h-9 shrink-0 items-center rounded-full bg-lime px-3.5 text-xs font-extrabold text-ink">Revisar</NuxtLink>
      </div>
      <div v-for="r in semTreino" :key="r.id" class="flex items-center gap-3 rounded-[18px] bg-card px-3.5 py-3">
        <NuxtLink :to="`/alunos/${r.id}/treino`" class="flex min-w-0 flex-1 items-center gap-3">
          <span class="flex size-10 shrink-0 items-center justify-center rounded-[12px] bg-raised text-muted"><AppIcon name="dumbbell" :size="18" /></span>
          <span class="flex min-w-0 flex-col gap-0.5">
            <span class="truncate text-[15px] font-semibold">{{ r.nome }}</span>
            <span class="truncate text-xs text-muted">Ainda sem treino · anamnese pronta</span>
          </span>
        </NuxtLink>
        <NuxtLink :to="`/alunos/${r.id}/treino`" class="flex min-h-9 shrink-0 items-center rounded-full bg-lime px-3.5 text-xs font-extrabold text-ink">Montar</NuxtLink>
      </div>
    </section>

    <section class="flex flex-col gap-3 lg:col-start-1 lg:row-start-6">
      <div class="flex items-center justify-between">
        <h2 class="font-display text-lg font-semibold">Alunos</h2>
        <button type="button" class="btn-ghost" @click="showInvite = true">
          <AppIcon name="plus" :size="18" /> Convidar
        </button>
      </div>

      <p v-if="linkError" class="text-sm text-danger" role="alert">{{ linkError }}</p>

      <div v-if="!students.length" class="flex flex-col gap-2 rounded-[20px] border border-dashed border-line p-5 text-center">
        <p class="font-semibold">Nenhum aluno ainda</p>
        <p class="text-sm text-muted">Toque em Convidar e mande o link pelo WhatsApp.</p>
      </div>

      <div v-for="s in students" :key="s.user_id" class="flex flex-col gap-3 rounded-[20px] bg-card px-3.5 py-3">
        <NuxtLink :to="`/alunos/${s.user_id}`" class="flex items-center gap-3.5">
          <AppAvatar :name="s.profile?.full_name ?? ''" :size="42" :color="alunoCobranca(s.user_id) ? COR_SITUACAO[alunoCobranca(s.user_id)!.situacao.key] : '#FF8A3D'" />
          <div class="flex min-w-0 flex-1 flex-col gap-0.5">
            <span class="truncate text-[15px] font-semibold">{{ s.profile?.full_name || 'Sem nome' }}</span>
            <span v-if="alunoCobranca(s.user_id)" class="truncate text-[13px]" :style="{ color: COR_SITUACAO[alunoCobranca(s.user_id)!.situacao.key] }">
              {{ alunoCobranca(s.user_id)!.planoNome ? `${alunoCobranca(s.user_id)!.planoNome} · ${alunoCobranca(s.user_id)!.situacao.detalhe}` : 'Sem plano de cobrança' }}
            </span>
            <span class="truncate text-[13px] text-muted">
              {{ linksOf(s.user_id).map((l) => firstName(nameOf(l.professional_id))).join(' + ') || 'Sem profissional' }}
            </span>
          </div>
          <span class="flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold" :class="seloAluno(s.user_id).cls">
            <AppIcon v-if="anamnesePronta(s.user_id)" name="dumbbell" :size="12" />{{ seloAluno(s.user_id).text }}
          </span>
        </NuxtLink>
        <div v-if="isAdmin && missingNutris(s.user_id).length" class="flex flex-wrap gap-2">
          <button
            v-for="n in missingNutris(s.user_id)"
            :key="n.user_id"
            type="button"
            class="btn-ghost min-h-9 text-xs"
            @click="linkNutri(n.user_id, s.user_id)"
          >
            <AppIcon name="leaf" :size="14" /> Vincular {{ firstName(n.profile?.full_name ?? 'nutri') }}
          </button>
        </div>
      </div>
    </section>

    <div class="flex flex-col gap-[22px] lg:col-start-2 lg:row-span-4 lg:row-start-3">
      <section class="flex flex-col gap-4 rounded-[26px] border border-violet-line bg-violet-deep p-5">
        <span class="flex items-center gap-1.5 text-xs font-bold tracking-[.08em] text-violet-soft uppercase">
          <AppIcon name="sparkle" :size="16" /> Agente
        </span>
        <p class="font-display text-xl leading-tight font-semibold">O agente monta treino e dieta a partir da anamnese</p>
        <p class="text-sm text-muted">Abra um aluno, toque em Treino e gere o rascunho. Você revisa o treino, o nutricionista revisa a dieta, e só então o aluno recebe.</p>
        <NuxtLink to="/agente" class="btn-ghost self-start"><AppIcon name="edit" :size="16" /> Configurar instruções do agente</NuxtLink>
      </section>

      <section class="flex flex-col gap-3">
        <h2 class="font-display text-lg font-semibold">Equipe</h2>
        <div v-for="n in nutris" :key="n.user_id" class="flex items-center gap-3.5 rounded-[20px] bg-card px-3.5 py-3">
          <AppAvatar :name="n.profile?.full_name ?? ''" :size="42" color="#8B7CFF" />
          <div class="flex min-w-0 flex-1 flex-col gap-0.5">
            <span class="truncate text-[15px] font-semibold">{{ n.profile?.full_name }}</span>
            <span class="truncate text-[13px] text-muted">Nutricionista{{ n.registry ? ` · ${n.registry}` : '' }}</span>
          </div>
        </div>
        <p v-if="!nutris.length" class="text-sm text-muted">
          Convide seu nutricionista parceiro: ele cria e assina as dietas dos alunos.
        </p>
      </section>

      <section v-if="data?.invites.length" class="flex flex-col gap-3">
        <h2 class="font-display text-lg font-semibold">Convites abertos</h2>
        <div v-for="i in data.invites" :key="i.id" class="flex items-center gap-3 rounded-[20px] border border-line px-3.5 py-3">
          <div class="flex min-w-0 flex-1 flex-col gap-0.5">
            <span class="truncate text-sm font-semibold">{{ i.name || 'Sem nome' }}</span>
            <span class="text-xs text-muted">
              {{ i.role === 'nutri' ? 'Nutricionista' : 'Aluno' }} · vence {{ new Date(i.expires_at).toLocaleDateString('pt-BR') }}
            </span>
          </div>
          <button type="button" class="text-xs text-muted underline-offset-4 hover:underline" @click="cancelInvite(i.id)">Cancelar</button>
        </div>
      </section>
    </div>

    <PagamentoSheet
      v-if="pagando"
      :organization-id="orgId"
      :aluno="pagando"
      @close="pagando = null"
      @saved="refreshGestao()"
    />

    <InviteSheet
      v-if="showInvite"
      :organization-id="orgId"
      :allow-nutri="isAdmin"
      @close="showInvite = false"
      @created="refresh()"
    />
  </main>
</template>

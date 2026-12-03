<!-- Escolher um modelo de treino pronto para começar o treino do aluno. -->
<script setup lang="ts">
import type { Database } from '~/types/database.types'

const props = defineProps<{
  organizationId: string
  perfil: PerfilAluno | null
  primeiroNome: string
  /** Já existe rascunho: usar o modelo substitui. */
  substitui: boolean
}>()
const emit = defineEmits<{ close: []; usar: [modelo: Modelo, adaptar: boolean] }>()

const supabase = useSupabaseClient<Database>()
const user = useSupabaseUser()
const { mostrar } = useAviso()

const modelos = ref<Modelo[] | null>(null)
const erro = ref('')
const filtro = ref<'todos' | 'plataforma' | 'meus'>('todos')
const busca = ref('')
const aberto = ref<Modelo | null>(null)
const adaptar = ref(!!props.perfil)

async function carregar() {
  const { data, error } = await supabase
    .from('plan_templates')
    .select('id, organization_id, name, description, goal, experience, days_per_week, place, content, times_used, created_by')
    .eq('kind', 'treino')
    .or(`organization_id.is.null,organization_id.eq.${props.organizationId}`)
    .order('name')
  if (error) return (erro.value = friendlyError(error))
  modelos.value = data as unknown as Modelo[]
}
onMounted(carregar)

const comNota = computed(() => (modelos.value ?? []).map((m) => ({ m, c: combinacao(m, props.perfil) })))

const filtrados = computed(() => {
  const q = chaveNome(busca.value)
  return comNota.value.filter(({ m }) =>
    (filtro.value === 'todos' || (filtro.value === 'plataforma') === (m.organization_id === null))
    && (!q || chaveNome(`${m.name} ${m.description ?? ''}`).includes(q)),
  )
})

/** Os que combinam com o aluno (todos os critérios ou só um de fora), melhores primeiro. */
const combinam = computed(() =>
  filtrados.value
    .filter(({ c }) => c.total >= 2 && c.acertos >= c.total - 1)
    .sort((x, y) => y.c.acertos / y.c.total - x.c.acertos / x.c.total || y.m.times_used - x.m.times_used)
    .slice(0, 3),
)
const outros = computed(() => {
  const ids = new Set(combinam.value.map(({ m }) => m.id))
  return filtrados.value.filter(({ m }) => !ids.has(m.id))
})

const totalExercicios = (m: Modelo) => m.content.dias.reduce((s, d) => s + d.exercicios.length, 0)

function usar() {
  if (!aberto.value) return
  if (props.substitui && !confirm('Usar este modelo substitui o rascunho atual, inclusive as suas edições. Continuar?')) return
  emit('usar', aberto.value, adaptar.value)
}

async function apagar(m: Modelo) {
  if (!confirm(`Apagar o modelo "${m.name}"? Os treinos já montados com ele não mudam.`)) return
  const { error } = await supabase.from('plan_templates').delete().eq('id', m.id)
  if (error) return mostrar(friendlyError(error))
  modelos.value = (modelos.value ?? []).filter((x) => x.id !== m.id)
  aberto.value = null
  mostrar('Modelo apagado')
}
</script>

<template>
  <BottomSheet
    :title="aberto ? aberto.name : 'Modelos de treino'"
    :subtitle="aberto ? (aberto.organization_id ? 'Modelo da sua assessoria' : 'Modelo Eu Fitness') : `Escolha um ponto de partida para ${primeiroNome}`"
    @close="emit('close')"
  >
    <!-- Detalhe do modelo -->
    <template v-if="aberto">
      <button type="button" class="flex items-center gap-1 self-start text-sm text-muted" @click="aberto = null">
        <AppIcon name="back" :size="16" /> Todos os modelos
      </button>
      <p v-if="aberto.description" class="text-sm text-muted">{{ aberto.description }}</p>
      <div class="flex flex-wrap gap-1.5">
        <span
          v-for="it in combinacao(aberto, perfil).itens"
          :key="it.label"
          class="rounded-full px-2.5 py-1 text-xs font-semibold"
          :class="it.ok ? 'bg-[rgba(198,244,50,0.14)] text-lime' : 'bg-card text-muted'"
        >{{ it.ok ? '✓ ' : '' }}{{ it.label }}</span>
      </div>
      <div class="flex flex-col gap-2">
        <div v-for="(dia, i) in aberto.content.dias" :key="i" class="rounded-[18px] border border-line bg-card p-3.5">
          <p class="text-sm font-semibold">{{ dia.nome }} <span class="font-normal text-muted">· {{ dia.foco }}</span></p>
          <ul class="mt-1.5 flex flex-col gap-0.5 text-sm text-muted">
            <li v-for="(ex, j) in dia.exercicios" :key="j" class="flex justify-between gap-3">
              <span class="min-w-0 truncate">{{ ex.nome }}</span>
              <span class="shrink-0 text-faint">{{ ex.series }} × {{ ex.repeticoes }}</span>
            </li>
          </ul>
        </div>
      </div>
      <label v-if="perfil" class="flex items-start gap-3 rounded-[18px] border border-violet-line bg-violet-deep p-3.5 text-sm">
        <input v-model="adaptar" type="checkbox" class="mt-0.5 size-5 shrink-0 accent-[#8B5CF6]">
        <span>
          <span class="font-semibold">Pedir à IA para adaptar à anamnese de {{ primeiroNome }}</span>
          <span class="block text-muted">Ajusta dores, limitações e tempo de treino, mantendo a estrutura do modelo.</span>
        </span>
      </label>
      <button type="button" class="btn-primary" @click="usar">Usar este modelo</button>
      <p class="text-center text-xs text-faint">Vira um rascunho: você revisa e aprova antes de {{ primeiroNome }} receber.</p>
      <button
        v-if="aberto.organization_id && aberto.created_by === user?.sub"
        type="button"
        class="flex items-center justify-center gap-1.5 self-center py-1 text-sm text-danger"
        @click="apagar(aberto)"
      >
        <AppIcon name="trash" :size="16" /> Apagar modelo
      </button>
    </template>

    <!-- Lista -->
    <template v-else>
      <input v-model="busca" type="search" class="field" placeholder="Buscar modelo" aria-label="Buscar modelo">
      <div class="flex gap-2" role="group" aria-label="Filtrar modelos">
        <button
          v-for="f in [{ v: 'todos', l: 'Todos' }, { v: 'plataforma', l: 'Eu Fitness' }, { v: 'meus', l: 'Da assessoria' }] as const"
          :key="f.v"
          type="button"
          class="rounded-full px-3.5 py-1.5 text-sm font-semibold"
          :class="filtro === f.v ? 'bg-lime text-ink' : 'border border-line bg-card text-muted'"
          :aria-pressed="filtro === f.v"
          @click="filtro = f.v"
        >{{ f.l }}</button>
      </div>

      <p v-if="erro" class="text-sm text-danger" role="alert">{{ erro }}</p>
      <p v-else-if="!modelos" class="text-center text-sm text-muted">Carregando…</p>
      <p v-else-if="!filtrados.length" class="text-center text-sm text-muted">
        {{ filtro === 'meus' ? 'Nenhum modelo da assessoria ainda. Monte um treino e toque em "Salvar como modelo".' : 'Nenhum modelo encontrado.' }}
      </p>

      <template v-else>
        <section v-if="combinam.length" class="flex flex-col gap-2">
          <h3 class="text-xs font-bold tracking-[.06em] text-lime uppercase">Combinam com {{ primeiroNome }}</h3>
          <button
            v-for="{ m, c } in combinam"
            :key="m.id"
            type="button"
            class="flex flex-col gap-1 rounded-[18px] border border-[rgba(198,244,50,0.35)] bg-card p-3.5 text-left"
            @click="aberto = m"
          >
            <span class="flex items-center justify-between gap-2">
              <span class="font-semibold">{{ m.name }}</span>
              <span class="shrink-0 text-xs font-semibold text-lime">{{ c.acertos }} de {{ c.total }}</span>
            </span>
            <span class="text-xs text-muted">{{ m.content.dias.length }} treinos · {{ totalExercicios(m) }} exercícios · {{ c.itens.map((i) => i.label).join(' · ') }}</span>
          </button>
        </section>

        <section class="flex flex-col gap-2">
          <h3 v-if="combinam.length" class="text-xs font-bold tracking-[.06em] text-faint uppercase">Outros modelos</h3>
          <button
            v-for="{ m } in outros"
            :key="m.id"
            type="button"
            class="flex flex-col gap-1 rounded-[18px] border border-line bg-card p-3.5 text-left"
            @click="aberto = m"
          >
            <span class="flex items-center justify-between gap-2">
              <span class="font-semibold">{{ m.name }}</span>
              <span v-if="m.organization_id" class="shrink-0 rounded-full bg-raised px-2 py-0.5 text-[11px] text-muted">Seu</span>
            </span>
            <span class="text-xs text-muted">{{ m.description || `${m.content.dias.length} treinos · ${totalExercicios(m)} exercícios` }}</span>
          </button>
        </section>
      </template>
    </template>
  </BottomSheet>
</template>

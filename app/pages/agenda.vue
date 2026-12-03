<script setup lang="ts">
import type { Database } from '~/types/database.types'
import type { Aula } from '~/composables/useAgenda'

// Agenda da semana do personal: horários fixos, desmarcações e reposições.
definePageMeta({ roles: ['personal'], middleware: 'role' })

type Slot = Database['public']['Tables']['schedule_slots']['Row']

const { me } = useMe()
const { carregar, desmarcar, remarcar } = useAgenda()
const { carregar: carregarCobranca } = useCobranca()
const { mostrar } = useAviso()

const orgId = computed(() => me.value!.current!.organization_id)
const hoje = hojeIso()
const semana = ref(inicioDaSemana(hoje))
const selecionado = ref(hoje)
const fimSemana = computed(() => somaDias(semana.value, 6))

const { data: alunos } = await useAsyncData('agenda-alunos', async () => {
  const c = await carregarCobranca()
  return c.alunos
})
const { data, refresh } = await useAsyncData('agenda-semana', () => carregar(semana.value, fimSemana.value), { watch: [semana] })

const nome = (id: string) => alunos.value?.find((a) => a.id === id)?.nome ?? 'Aluno'
const ativos = computed(() => (alunos.value ?? []).filter((a) => a.status === 'ativo').map((a) => ({ id: a.id, nome: a.nome })))

const dias = computed(() => Array.from({ length: 7 }, (_, i) => {
  const iso = somaDias(semana.value, i)
  const d = isoParaData(iso)
  const aulas = (data.value?.aulas ?? []).filter((a) => a.data === iso)
  return { iso, curto: DIAS_SEMANA_CURTO[d.getDay()], num: d.getDate(), total: aulas.filter((a) => !a.desmarcada).length }
}))
const aulasDoDia = computed(() => (data.value?.aulas ?? []).filter((a) => a.data === selecionado.value))
const totalSemana = computed(() => (data.value?.aulas ?? []).filter((a) => !a.desmarcada).length)
const tituloDia = computed(() => {
  const d = isoParaData(selecionado.value)
  return `${DIAS_SEMANA[d.getDay()]}, ${d.getDate()} de ${MESES[d.getMonth()]!.toLowerCase()}${selecionado.value === hoje ? ' (hoje)' : ''}`
})
const intervalo = computed(() => {
  const a = isoParaData(semana.value), b = isoParaData(fimSemana.value)
  const m = (d: Date) => MESES[d.getMonth()]!.slice(0, 3).toLowerCase()
  return `${a.getDate()} ${m(a)} – ${b.getDate()} ${m(b)}`
})

function mudarSemana(n: number) {
  semana.value = somaDias(semana.value, 7 * n)
  selecionado.value = n === 0 ? hoje : semana.value
}

const marcando = ref(false)
const editando = ref<Slot | null>(null)

function abrir(aula: Aula) {
  if (aula.tipo !== 'fixo') return
  editando.value = data.value?.slots.find((s) => s.id === aula.id) ?? null
}

async function desmarcarAula(aula: Aula) {
  try {
    const desfazer = await desmarcar(aula)
    await refresh()
    const quando = aula.data === hoje ? 'hoje' : `no dia ${dataCurta(aula.data)}`
    mostrar(aula.tipo === 'extra' ? 'Aula removida' : `Desmarcada só ${quando}`, async () => {
      await desfazer()
      await refresh()
    })
  } catch (e) {
    mostrar(friendlyError(e))
  }
}

async function desfazerDesmarcar(aula: Aula) {
  await remarcar(aula)
  await refresh()
}
</script>

<template>
  <main class="flex flex-col gap-[18px] px-5 pt-6 pb-10 lg:px-0">
    <AppHeader />
    <PageTitle kicker="Sua semana" title="Agenda">
      <button type="button" class="btn-ghost" @click="marcando = true"><AppIcon name="plus" :size="18" /> Marcar aula</button>
    </PageTitle>

    <div class="flex items-center justify-between gap-3">
      <div class="flex flex-col">
        <h1 class="font-display text-2xl font-bold lg:hidden">Agenda</h1>
        <span class="text-sm text-muted">{{ intervalo }} · {{ totalSemana }} aulas</span>
      </div>
      <div class="flex gap-1.5">
        <button type="button" aria-label="Semana anterior" class="flex size-11 items-center justify-center rounded-[14px] border border-line bg-card" @click="mudarSemana(-1)">
          <AppIcon name="back" :size="18" />
        </button>
        <button v-if="semana !== inicioDaSemana(hoje)" type="button" class="btn-ghost min-h-11" @click="mudarSemana(0)">Hoje</button>
        <button type="button" aria-label="Próxima semana" class="flex size-11 items-center justify-center rounded-[14px] border border-line bg-card" @click="mudarSemana(1)">
          <AppIcon name="back" :size="18" class="rotate-180" />
        </button>
      </div>
    </div>

    <div class="grid grid-cols-7 gap-1.5 lg:gap-3">
      <button
        v-for="d in dias"
        :key="d.iso"
        type="button"
        class="flex h-[76px] flex-col items-center justify-center gap-0.5 rounded-[16px] border transition"
        :class="selecionado === d.iso ? 'border-lime bg-lime text-ink' : d.iso === hoje ? 'border-lime bg-card' : 'border-line bg-card'"
        :aria-pressed="selecionado === d.iso"
        @click="selecionado = d.iso"
      >
        <span class="text-[11px] font-bold opacity-80">{{ d.curto }}</span>
        <span class="font-display text-[17px] font-bold">{{ d.num }}</span>
        <span class="text-[10px] font-extrabold">{{ d.total }} {{ d.total === 1 ? 'aula' : 'aulas' }}</span>
      </button>
    </div>

    <h2 class="text-xs font-bold tracking-[.08em] text-muted uppercase">{{ tituloDia }}</h2>

    <div v-if="!aulasDoDia.length" class="flex flex-col gap-2 rounded-[20px] border border-dashed border-line p-5 text-center">
      <p class="font-semibold">Nenhuma aula neste dia</p>
      <p class="text-sm text-muted">Toque em Marcar aula para adicionar um horário.</p>
    </div>

    <div class="flex flex-col gap-2">
      <div v-for="aula in aulasDoDia" :key="aula.tipo + aula.id" class="flex items-stretch gap-3">
        <span class="w-11 shrink-0 pt-3.5 font-display text-xs font-bold text-faint">{{ aula.hora }}</span>
        <div
          class="flex flex-1 items-center gap-3 rounded-[16px] border px-3 py-2.5"
          :class="aula.desmarcada ? 'border-line' : aula.tipo === 'extra' ? 'border-violet-line bg-violet-deep' : 'border-line bg-card'"
        >
          <span class="w-1 self-stretch rounded-full" :class="aula.desmarcada ? 'bg-faint' : aula.tipo === 'extra' ? 'bg-violet' : 'bg-lime'" />
          <button type="button" class="flex min-w-0 flex-1 flex-col gap-0.5 text-left" :disabled="aula.tipo !== 'fixo'" @click="abrir(aula)">
            <span class="truncate text-sm font-semibold" :class="aula.desmarcada ? 'text-faint line-through' : ''">{{ nome(aula.alunoId) }}</span>
            <span class="truncate text-xs text-muted">
              <template v-if="aula.desmarcada">Desmarcada{{ aula.motivo ? ` · ${aula.motivo}` : '' }}</template>
              <template v-else-if="aula.tipo === 'extra'">{{ aula.extraKind === 'reposicao' ? 'Reposição' : 'Aula avulsa' }} · só neste dia</template>
              <template v-else>{{ todoDia(isoParaData(aula.data).getDay()) }} · toque para editar</template>
            </span>
          </button>
          <button v-if="aula.desmarcada" type="button" class="btn-ghost min-h-9 text-xs" @click="desfazerDesmarcar(aula)">Desfazer</button>
          <button
            v-else
            type="button"
            class="min-h-9 shrink-0 rounded-full border border-line px-3 text-xs font-bold text-muted"
            :aria-label="aula.tipo === 'extra' ? `Remover a aula de ${nome(aula.alunoId)}` : `Desmarcar só neste dia a aula de ${nome(aula.alunoId)}`"
            @click="desmarcarAula(aula)"
          >
            {{ aula.tipo === 'extra' ? 'Remover' : 'Desmarcar' }}
          </button>
        </div>
      </div>
    </div>

    <div class="flex flex-wrap gap-3 text-[11px] font-semibold text-muted">
      <span class="flex items-center gap-1.5"><i class="inline-block size-2.5 rounded-[3px] bg-lime" />Toda semana</span>
      <span class="flex items-center gap-1.5"><i class="inline-block size-2.5 rounded-[3px] bg-violet" />Reposição ou avulsa</span>
      <span class="flex items-center gap-1.5"><i class="inline-block size-2.5 rounded-[3px] bg-faint" />Desmarcada</span>
    </div>

    <button
      type="button"
      aria-label="Marcar aula"
      class="fixed right-5 bottom-[calc(96px+env(safe-area-inset-bottom))] z-20 flex size-14 items-center justify-center rounded-[20px] bg-lime text-ink shadow-[0_10px_30px_rgba(198,244,50,0.25)] lg:hidden"
      @click="marcando = true"
    >
      <AppIcon name="plus" :size="26" />
    </button>

    <HorarioSheet
      v-if="marcando || editando"
      :organization-id="orgId"
      :alunos="ativos"
      :data="selecionado"
      :slot="editando"
      @close="marcando = false; editando = null"
      @saved="refresh()"
    />
  </main>
</template>

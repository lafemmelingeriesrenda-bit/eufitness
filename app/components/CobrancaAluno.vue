<!--
  Plano e pagamento de um aluno, na ficha: situação, barra até o vencimento,
  horários da semana e os pagamentos. Só para o personal (e o admin).
-->
<script setup lang="ts">
import type { Database } from '~/types/database.types'
import type { Pagamento } from '~/composables/useCobranca'

const props = defineProps<{ studentId: string }>()

const { me } = useMe()
const { carregar, cobrar } = useCobranca()
const orgId = computed(() => me.value!.current!.organization_id)

const { data, refresh } = await useAsyncData(`cobranca-${props.studentId}`, async () => {
  const c = await carregar()
  return { ...c, aluno: c.alunos.find((a) => a.id === props.studentId) ?? null }
})
const supabase = useSupabaseClient<Database>()
const { data: horarios } = await useAsyncData(`horarios-${props.studentId}`, async () => {
  const { data: h } = await supabase.from('schedule_slots').select('weekday, starts_at').eq('student_id', props.studentId).order('starts_at')
  return h ?? []
})

const aluno = computed(() => data.value?.aluno ?? null)
const pagamentos = computed(() => (data.value?.pagamentos ?? []).filter((p) => p.student_id === props.studentId))
const todos = ref(false)
const editandoPlano = ref(false)
const pagando = ref(false)
const editando = ref<Pagamento | null>(null)

const s = computed(() => aluno.value?.situacao ?? null)
/** Quanto do período já passou, para a barra (0 a 100). */
const barra = computed(() => {
  const x = s.value
  if (!x?.ultimo || !x.vencimento || !aluno.value?.planoDias) return null
  const passou = diferencaDias(hojeIso(), x.ultimo)
  return Math.min(100, Math.max(3, Math.round((passou / aluno.value.planoDias) * 100)))
})
const aulasTexto = computed(() => {
  const h = [...(horarios.value ?? [])].sort((a, b) => ordemDia(a.weekday) - ordemDia(b.weekday) || a.starts_at.localeCompare(b.starts_at))
  return h.map((x) => `${DIAS_SEMANA_CURTO[x.weekday]} ${hora(x.starts_at)}`).join(' · ')
})
const linkCobranca = computed(() => (aluno.value ? cobrar(aluno.value, data.value?.ajustes ?? null).link : null))

async function atualizar() {
  await refresh()
}
</script>

<template>
  <section v-if="aluno" class="flex flex-col gap-3">
    <h2 class="font-display text-lg font-semibold">Plano e pagamento</h2>

    <div class="flex flex-col gap-4 rounded-[22px] bg-card p-4">
      <div class="flex items-start justify-between gap-3">
        <div class="flex min-w-0 flex-col gap-0.5">
          <span class="font-display text-lg font-semibold">{{ aluno.planoNome ?? 'Sem plano' }}<template v-if="aluno.planoNome"> · {{ brl(aluno.valor, false) }}</template></span>
          <span class="text-[13px] text-muted">{{ aluno.forma ?? 'Defina o plano para calcular o vencimento' }}</span>
        </div>
        <span class="shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold" :class="SELO_SITUACAO[aluno.situacao.key]">{{ aluno.situacao.texto }}</span>
      </div>

      <div v-if="barra !== null" class="flex flex-col gap-2">
        <div class="flex justify-between text-xs text-muted">
          <span>Pago em {{ dataCurta(s!.ultimo!) }}</span>
          <span>Vence {{ dataCurta(s!.vencimento!) }}</span>
        </div>
        <div class="h-2.5 overflow-hidden rounded-full bg-line">
          <div class="h-full rounded-full" :style="{ width: `${barra}%`, background: COR_SITUACAO[aluno.situacao.key] }" />
        </div>
        <span class="text-sm font-semibold" :style="{ color: COR_SITUACAO[aluno.situacao.key] }">{{ aluno.situacao.detalhe }}</span>
      </div>
      <p v-else class="text-sm" :style="{ color: COR_SITUACAO[aluno.situacao.key] }">{{ aluno.situacao.detalhe }}</p>

      <div class="grid grid-cols-2 gap-2">
        <div class="rounded-[14px] bg-raised px-3 py-2.5">
          <div class="text-[11px] font-bold tracking-[.06em] text-faint uppercase">Aulas</div>
          <div class="mt-0.5 text-[13px] font-semibold">{{ aulasTexto || 'Sem horário' }}</div>
        </div>
        <div class="rounded-[14px] bg-raised px-3 py-2.5">
          <div class="text-[11px] font-bold tracking-[.06em] text-faint uppercase">Observações</div>
          <div class="mt-0.5 truncate text-[13px] font-semibold">{{ aluno.obs || '—' }}</div>
        </div>
      </div>

      <div class="flex flex-col gap-2">
        <button v-if="aluno.planoNome" type="button" class="btn-primary h-[52px] text-base" @click="pagando = true">Registrar pagamento</button>
        <button v-else type="button" class="btn-primary h-[52px] text-base" @click="editandoPlano = true">Definir plano e valor</button>
        <div class="grid grid-cols-2 gap-2">
          <a
            v-if="aluno.planoNome && aluno.planoDias !== 0 && linkCobranca"
            :href="linkCobranca"
            target="_blank"
            rel="noopener"
            class="btn-ghost justify-center py-3"
          >
            <AppIcon name="whatsapp" :size="18" /> Cobrar
          </a>
          <button type="button" class="btn-ghost justify-center py-3" :class="{ 'col-span-2': !(aluno.planoNome && aluno.planoDias !== 0 && linkCobranca) }" @click="editandoPlano = true">
            <AppIcon name="edit" :size="16" /> Editar plano
          </button>
        </div>
      </div>
    </div>

    <div v-if="pagamentos.length" class="flex flex-col divide-y divide-line rounded-[20px] bg-card px-4">
      <button
        v-for="p in (todos ? pagamentos : pagamentos.slice(0, 3))"
        :key="p.id"
        type="button"
        class="flex items-center justify-between gap-3 py-3 text-left"
        @click="editando = p"
      >
        <span class="flex flex-col gap-0.5">
          <span class="text-sm font-semibold">{{ dataBr(p.paid_on) }}</span>
          <span class="text-xs text-muted">{{ p.method || '—' }}</span>
        </span>
        <span class="font-bold text-lime">{{ brl(p.amount) }}</span>
      </button>
    </div>
    <button v-if="pagamentos.length > 3" type="button" class="text-sm text-muted underline-offset-4 hover:underline" @click="todos = !todos">
      {{ todos ? 'Mostrar menos' : `Ver todos os pagamentos (${pagamentos.length})` }}
    </button>

    <PlanoAlunoSheet
      v-if="editandoPlano"
      :organization-id="orgId"
      :aluno="aluno"
      :planos="data?.planos ?? []"
      @close="editandoPlano = false"
      @saved="atualizar"
    />
    <PagamentoSheet
      v-if="pagando || editando"
      :organization-id="orgId"
      :aluno="aluno"
      :pagamento="editando"
      @close="pagando = false; editando = null"
      @saved="atualizar"
    />
  </section>
</template>

<script setup lang="ts">
import type { Database } from '~/types/database.types'
import type { Pagamento } from '~/composables/useCobranca'

// Financeiro do personal: recebido, a receber, custos e lucro do mês e do ano.
definePageMeta({ roles: ['personal'], middleware: 'role' })

type Gasto = Database['public']['Tables']['expenses']['Row']

const supabase = useSupabaseClient<Database>()
const { me } = useMe()
const { carregar } = useCobranca()

const orgId = computed(() => me.value!.current!.organization_id)
const isAdmin = computed(() => !!me.value?.current?.is_admin)
const hoje = hojeIso()
const [anoHoje, mesHoje] = hoje.split('-').map(Number) as [number, number]
const ano = ref(anoHoje)
const mes = ref(mesHoje)

const { data: cobranca, refresh: refreshCobranca } = await useAsyncData('fin-cobranca', carregar)
const { data, refresh } = await useAsyncData('fin-ano', async () => {
  const de = `${ano.value - 1}-12-01`
  const ate = `${ano.value}-12-31`
  const [pag, gas] = await Promise.all([
    supabase.from('payments').select('*').eq('organization_id', orgId.value).gte('paid_on', de).lte('paid_on', ate).order('paid_on', { ascending: false }),
    supabase.from('expenses').select('*').eq('organization_id', orgId.value).gte('spent_on', de).lte('spent_on', ate).order('spent_on', { ascending: false }),
  ])
  return { pagamentos: pag.data ?? [], gastos: gas.data ?? [] }
}, { watch: [ano] })

async function atualizar() {
  await Promise.all([refresh(), refreshCobranca()])
}

const custoFixo = computed(() => Number(cobranca.value?.ajustes?.fixed_cost ?? 0))
const chaveMes = (a: number, m: number) => `${a}-${String(m).padStart(2, '0')}`
const doMes = <T extends { paid_on?: string; spent_on?: string }>(lista: T[], a: number, m: number) =>
  lista.filter((x) => (x.paid_on ?? x.spent_on ?? '').startsWith(chaveMes(a, m)))
const soma = (lista: { amount: number | string }[]) => lista.reduce((t, x) => t + Number(x.amount), 0)

const recebidosMes = computed(() => doMes(data.value?.pagamentos ?? [], ano.value, mes.value))
const gastosMes = computed(() => doMes(data.value?.gastos ?? [], ano.value, mes.value))
const recebido = computed(() => soma(recebidosMes.value))
const fixoMes = computed(() => custoFixoDoMes(custoFixo.value, ano.value, mes.value, hoje))
const custos = computed(() => fixoMes.value + soma(gastosMes.value))
const lucro = computed(() => recebido.value - custos.value)
const mesAtual = computed(() => ano.value === anoHoje && mes.value === mesHoje)

// Só faz sentido no mês atual: quem está atrasado e quem vence até o fim do mês.
const fimDoMes = computed(() => `${chaveMes(ano.value, mes.value)}-${new Date(ano.value, mes.value, 0).getDate()}`)
const ativos = computed(() => (cobranca.value?.alunos ?? []).filter((a) => a.status === 'ativo' && a.planoDias))
const atrasado = computed(() => ativos.value.filter((a) => a.situacao.key === 'bad').reduce((t, a) => t + a.valor, 0))
const aVencer = computed(() => ativos.value
  .filter((a) => a.situacao.key !== 'bad' && a.situacao.vencimento && a.situacao.vencimento <= fimDoMes.value)
  .reduce((t, a) => t + a.valor, 0))
const previsto = computed(() => recebido.value + atrasado.value + aVencer.value)
const pct = computed(() => (previsto.value ? Math.round((recebido.value / previsto.value) * 100) : 0))

// Comparação justa: o mês passado até o mesmo dia.
const comparacao = computed(() => {
  if (!mesAtual.value) return null
  const [a, m] = mes.value === 1 ? [ano.value - 1, 12] : [ano.value, mes.value - 1]
  const dia = Number(hoje.slice(8, 10))
  const ate = `${chaveMes(a, m)}-${String(dia).padStart(2, '0')}`
  const antes = doMes(data.value?.pagamentos ?? [], a, m).filter((p) => p.paid_on <= ate)
  return { dif: recebido.value - soma(antes), mes: MESES[m - 1]!.slice(0, 3).toLowerCase(), dia }
})

const barras = computed(() => {
  const v = Array.from({ length: 12 }, (_, i) => soma(doMes(data.value?.pagamentos ?? [], ano.value, i + 1)))
  const max = Math.max(1, ...v)
  return v.map((x, i) => ({ mes: i + 1, valor: x, altura: Math.max(4, Math.round((x / max) * 96)), letra: MESES[i]![0] }))
})
const totalAno = computed(() => barras.value.reduce((t, b) => t + b.valor, 0))
const custosAno = computed(() => Array.from({ length: 12 }, (_, i) => custoFixoDoMes(custoFixo.value, ano.value, i + 1, hoje)).reduce((t, x) => t + x, 0)
  + soma((data.value?.gastos ?? []).filter((g) => g.spent_on.startsWith(`${ano.value}-`))))

function mudarMes(n: number) {
  let m = mes.value + n, a = ano.value
  if (m < 1) { m = 12; a-- }
  if (m > 12) { m = 1; a++ }
  mes.value = m
  ano.value = a
}

const nome = (id: string | null) => (id ? cobranca.value?.alunos.find((a) => a.id === id)?.nome : null) ?? 'Aluno excluído'
const alunoDoPagamento = (p: Pagamento) => {
  const a = cobranca.value?.alunos.find((x) => x.id === p.student_id)
  return { id: p.student_id ?? '', nome: nome(p.student_id), valor: Number(p.amount), forma: p.method, planoDias: a?.planoDias ?? null }
}

const editandoPagamento = ref<Pagamento | null>(null)
const lancando = ref(false)
const editandoGasto = ref<Gasto | null>(null)
const ajustando = ref(false)
const todosRecebimentos = ref(false)

function exportar() {
  const linhas: (string | number)[][] = [['Data', 'Tipo', 'Aluno ou descrição', 'Forma', 'Valor (R$)']]
  for (const p of (data.value?.pagamentos ?? []).filter((x) => x.paid_on.startsWith(`${ano.value}-`)).reverse()) {
    linhas.push([dataBr(p.paid_on), 'Recebimento', nome(p.student_id), p.method ?? '', Number(p.amount)])
  }
  for (const g of (data.value?.gastos ?? []).filter((x) => x.spent_on.startsWith(`${ano.value}-`)).reverse()) {
    linhas.push([dataBr(g.spent_on), 'Gasto', g.description, '', -Number(g.amount)])
  }
  linhas.push([], ['Mês', 'Recebido', 'Custos', 'Lucro'])
  for (let m = 1; m <= 12; m++) {
    const r = soma(doMes(data.value?.pagamentos ?? [], ano.value, m))
    const c = custoFixoDoMes(custoFixo.value, ano.value, m, hoje) + soma(doMes(data.value?.gastos ?? [], ano.value, m))
    linhas.push([MESES[m - 1]!, r, c, r - c])
  }
  const blob = new Blob([csv(linhas)], { type: 'text/csv;charset=utf-8' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `financeiro-${ano.value}.csv`
  a.click()
  URL.revokeObjectURL(a.href)
}
</script>

<template>
  <main class="flex flex-col gap-[18px] px-5 pt-6 pb-10 lg:grid lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:items-start lg:gap-x-8 lg:gap-y-6 lg:px-0">
    <AppHeader />
    <PageTitle class="lg:col-span-2" kicker="Recebido, custos e lucro" title="Financeiro">
      <button v-if="isAdmin" type="button" class="btn-ghost" @click="ajustando = true"><AppIcon name="settings" :size="16" /> Ajustes da cobrança</button>
    </PageTitle>

    <div class="flex items-center justify-between gap-3 lg:col-span-2">
      <h1 class="font-display text-2xl font-bold lg:hidden">Financeiro</h1>
      <div class="flex items-center gap-1.5">
        <button type="button" aria-label="Mês anterior" class="flex size-11 items-center justify-center rounded-[14px] border border-line bg-card" @click="mudarMes(-1)">
          <AppIcon name="back" :size="18" />
        </button>
        <span class="min-w-[120px] text-center text-sm font-bold">{{ MESES[mes - 1] }} {{ ano }}</span>
        <button type="button" aria-label="Próximo mês" class="flex size-11 items-center justify-center rounded-[14px] border border-line bg-card" :disabled="mesAtual" :class="{ 'opacity-40': mesAtual }" @click="mudarMes(1)">
          <AppIcon name="back" :size="18" class="rotate-180" />
        </button>
      </div>
      <button v-if="isAdmin" type="button" aria-label="Ajustes da cobrança" class="flex size-11 items-center justify-center rounded-[14px] border border-line bg-card lg:hidden" @click="ajustando = true">
        <AppIcon name="settings" :size="18" />
      </button>
    </div>

    <div class="flex flex-col gap-[18px] lg:col-start-1">
      <section class="flex items-center gap-4 rounded-[24px] bg-card p-[18px]">
        <svg width="108" height="108" viewBox="0 0 112 112" role="img" :aria-label="mesAtual ? `${pct}% do previsto já recebido` : 'Recebido no mês'" class="shrink-0">
          <circle cx="56" cy="56" r="46" fill="none" stroke="#262B33" stroke-width="12" />
          <circle
            v-if="mesAtual"
            cx="56" cy="56" r="46" fill="none" stroke="#C6F432" stroke-width="12" stroke-linecap="round"
            stroke-dasharray="289" :stroke-dashoffset="289 - (289 * Math.min(pct, 100)) / 100" transform="rotate(-90 56 56)"
          />
          <circle v-else cx="56" cy="56" r="46" fill="none" stroke="#C6F432" stroke-width="12" />
          <text x="56" y="62" text-anchor="middle" fill="#F3F5F7" font-family="Unbounded, sans-serif" font-size="19" font-weight="700">{{ mesAtual ? `${pct}%` : 'ok' }}</text>
        </svg>
        <div class="flex min-w-0 flex-1 flex-col gap-1.5">
          <span class="text-xs font-bold tracking-[.08em] text-muted uppercase">{{ mesAtual ? `${MESES[mes - 1]} · até dia ${Number(hoje.slice(8, 10))}` : `${MESES[mes - 1]} fechado` }}</span>
          <span class="font-display text-[24px] leading-tight font-bold text-lime">{{ brl(recebido, false) }}</span>
          <span v-if="mesAtual" class="text-xs text-muted">recebido de {{ brl(previsto, false) }} previstos</span>
          <span v-if="mesAtual" class="flex flex-wrap gap-x-3 text-xs font-bold">
            <span v-if="atrasado" class="text-orange">{{ brl(atrasado, false) }} atrasado</span>
            <span class="text-faint">{{ brl(aVencer, false) }} a vencer</span>
          </span>
        </div>
      </section>

      <section class="grid grid-cols-2 gap-2.5">
        <div class="flex flex-col gap-1 rounded-[20px] bg-card p-3.5">
          <span class="text-[11px] font-bold tracking-[.06em] text-muted uppercase">{{ mesAtual ? 'Lucro até agora' : 'Lucro do mês' }}</span>
          <span class="font-display text-lg font-bold" :class="lucro < 0 ? 'text-danger' : ''">{{ brl(lucro, false) }}</span>
          <span class="text-[11px] text-faint">{{ brl(custos, false) }} de custos</span>
        </div>
        <div v-if="comparacao" class="flex flex-col gap-1 rounded-[20px] bg-card p-3.5">
          <span class="text-[11px] font-bold tracking-[.06em] text-muted uppercase">Vs. {{ comparacao.mes }} (até dia {{ comparacao.dia }})</span>
          <span class="font-display text-lg font-bold" :class="comparacao.dif >= 0 ? 'text-lime' : 'text-orange'">{{ comparacao.dif >= 0 ? '+' : '−' }}{{ brl(Math.abs(comparacao.dif), false) }}</span>
          <span class="text-[11px] text-faint">mesmo período</span>
        </div>
        <div v-else class="flex flex-col gap-1 rounded-[20px] bg-card p-3.5">
          <span class="text-[11px] font-bold tracking-[.06em] text-muted uppercase">Recebimentos</span>
          <span class="font-display text-lg font-bold">{{ recebidosMes.length }}</span>
          <span class="text-[11px] text-faint">no mês</span>
        </div>
      </section>

      <section class="flex flex-col gap-3 rounded-[24px] bg-card p-4">
        <div class="flex justify-between text-xs font-bold tracking-[.08em] text-muted uppercase">
          <span>Recebido por mês · {{ ano }}</span><span class="tracking-normal normal-case">{{ brl(totalAno, false) }}</span>
        </div>
        <div class="flex h-[120px] items-end gap-1.5">
          <button
            v-for="b in barras"
            :key="b.mes"
            type="button"
            class="flex h-full flex-1 flex-col items-center justify-end gap-1.5"
            :aria-label="`${MESES[b.mes - 1]}: ${brl(b.valor)}`"
            @click="mes = b.mes"
          >
            <span class="w-full rounded-t-[6px] rounded-b-[3px]" :class="b.mes === mes ? 'bg-lime' : 'bg-[#3A4150]'" :style="{ height: `${b.altura}px` }" />
            <span class="text-[10px] font-bold" :class="b.mes === mes ? 'text-lime' : 'text-faint'">{{ b.letra }}</span>
          </button>
        </div>
        <span v-if="isAdmin" class="text-xs text-faint">Lucro no ano: <strong class="text-muted">{{ brl(totalAno - custosAno, false) }}</strong> ({{ brl(custosAno, false) }} de custos)</span>
      </section>

      <button type="button" class="btn-ghost justify-center py-3" @click="exportar"><AppIcon name="download" :size="16" /> Exportar {{ ano }} para o contador (Excel)</button>
    </div>

    <div class="flex flex-col gap-[18px] lg:col-start-2 lg:row-start-3 lg:row-span-2">
      <section v-if="isAdmin" class="flex flex-col gap-2">
        <div class="flex items-center justify-between">
          <h2 class="font-display text-lg font-semibold">Custos de {{ MESES[mes - 1]!.toLowerCase() }}</h2>
          <button type="button" class="btn-ghost min-h-9 text-xs" @click="lancando = true"><AppIcon name="plus" :size="14" /> Gasto</button>
        </div>
        <div class="flex flex-col divide-y divide-line rounded-[20px] bg-card px-4">
          <button type="button" class="flex items-center justify-between gap-3 py-3 text-left" @click="ajustando = true">
            <span class="flex flex-col gap-0.5">
              <span class="text-sm font-semibold">Custo fixo · {{ brl(custoFixo, false) }}/mês</span>
              <span class="text-xs text-muted">{{ mesAtual ? 'Proporcional aos dias que já passaram' : 'Mês inteiro' }}</span>
            </span>
            <span class="font-bold text-danger">−{{ brl(fixoMes) }}</span>
          </button>
          <button v-for="g in gastosMes" :key="g.id" type="button" class="flex items-center justify-between gap-3 py-3 text-left" @click="editandoGasto = g">
            <span class="flex flex-col gap-0.5">
              <span class="text-sm font-semibold">{{ g.description }}</span>
              <span class="text-xs text-muted">{{ dataBr(g.spent_on) }}</span>
            </span>
            <span class="font-bold text-danger">−{{ brl(g.amount) }}</span>
          </button>
        </div>
      </section>

      <section class="flex flex-col gap-2">
        <h2 class="font-display text-lg font-semibold">Recebimentos</h2>
        <p v-if="!recebidosMes.length" class="rounded-[20px] bg-card p-4 text-sm text-muted">Nenhum recebimento em {{ MESES[mes - 1]!.toLowerCase() }}.</p>
        <div v-else class="flex flex-col divide-y divide-line rounded-[20px] bg-card px-4">
          <button
            v-for="p in (todosRecebimentos ? recebidosMes : recebidosMes.slice(0, 12))"
            :key="p.id"
            type="button"
            class="flex items-center justify-between gap-3 py-3 text-left"
            @click="editandoPagamento = p"
          >
            <span class="flex min-w-0 flex-col gap-0.5">
              <span class="truncate text-sm font-semibold">{{ nome(p.student_id) }}</span>
              <span class="text-xs text-muted">{{ dataBr(p.paid_on) }} · {{ p.method || '—' }}</span>
            </span>
            <span class="font-bold text-lime">{{ brl(p.amount) }}</span>
          </button>
        </div>
        <button v-if="recebidosMes.length > 12" type="button" class="text-sm text-muted underline-offset-4 hover:underline" @click="todosRecebimentos = !todosRecebimentos">
          {{ todosRecebimentos ? 'Mostrar menos' : `Ver todos (${recebidosMes.length})` }}
        </button>
      </section>
    </div>

    <PagamentoSheet
      v-if="editandoPagamento"
      :organization-id="orgId"
      :aluno="alunoDoPagamento(editandoPagamento)"
      :pagamento="editandoPagamento"
      @close="editandoPagamento = null"
      @saved="atualizar"
    />
    <GastoSheet
      v-if="lancando || editandoGasto"
      :organization-id="orgId"
      :gasto="editandoGasto"
      @close="lancando = false; editandoGasto = null"
      @saved="atualizar"
    />
    <AjustesCobrancaSheet
      v-if="ajustando"
      :organization-id="orgId"
      :ajustes="cobranca?.ajustes ?? null"
      :planos="cobranca?.planos ?? []"
      @close="ajustando = false"
      @saved="atualizar"
    />
  </main>
</template>

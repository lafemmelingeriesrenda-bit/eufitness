<!--
  Para o aluno: quando o plano vence, o valor, a chave Pix para copiar e as
  aulas dos próximos dias, com "Não vou" para avisar o personal.
-->
<script setup lang="ts">
import type { Database } from '~/types/database.types'

const supabase = useSupabaseClient<Database>()
const { me } = useMe()
const { mostrar } = useAviso()
const uid = computed(() => me.value!.profile.id)
const hoje = hojeIso()
const ate = somaDias(hoje, 6)

const { data: plano } = await useAsyncData('aluno-meu-plano', async () => {
  const { data } = await supabase.rpc('my_billing')
  return data?.[0] ?? null
})

const { data: aulas, refresh } = await useAsyncData('aluno-minhas-aulas', async () => {
  const [slots, extras] = await Promise.all([
    supabase.from('schedule_slots').select('id, weekday, starts_at').eq('student_id', uid.value),
    supabase.from('extra_sessions').select('id, on_date, starts_at, kind').eq('student_id', uid.value).gte('on_date', hoje).lte('on_date', ate),
  ])
  const ids = (slots.data ?? []).map((s) => s.id)
  const exc = ids.length
    ? (await supabase.from('slot_exceptions').select('slot_id, on_date').in('slot_id', ids).gte('on_date', hoje).lte('on_date', ate)).data ?? []
    : []
  const lista: { chave: string; slotId: string | null; data: string; hora: string; desmarcada: boolean; extra: string | null }[] = []
  for (let d = hoje; d <= ate; d = somaDias(d, 1)) {
    const dow = isoParaData(d).getDay()
    for (const s of slots.data ?? []) {
      if (s.weekday === dow) {
        lista.push({ chave: `${s.id}-${d}`, slotId: s.id, data: d, hora: hora(s.starts_at), desmarcada: exc.some((e) => e.slot_id === s.id && e.on_date === d), extra: null })
      }
    }
  }
  for (const x of extras.data ?? []) {
    lista.push({ chave: x.id, slotId: null, data: x.on_date, hora: hora(x.starts_at), desmarcada: false, extra: x.kind === 'reposicao' ? 'Reposição' : 'Aula avulsa' })
  }
  return lista.sort((a, b) => (a.data + a.hora).localeCompare(b.data + b.hora))
})

const s = computed(() => {
  const p = plano.value
  if (!p || p.plan_days === null) return null
  return situacao(p.last_paid_on, p.plan_days, hoje)
})
const mostraPlano = computed(() => !!s.value && s.value.key !== 'avulso')
const copiado = ref(false)

async function copiarPix() {
  if (!plano.value?.pix_key) return
  try {
    await navigator.clipboard.writeText(plano.value.pix_key)
    copiado.value = true
    setTimeout(() => (copiado.value = false), 2000)
  } catch {
    mostrar('Não deu para copiar. Segure a chave para copiar.')
  }
}

function quando(d: string) {
  if (d === hoje) return 'Hoje'
  if (d === somaDias(hoje, 1)) return 'Amanhã'
  return DIAS_SEMANA_CURTO[isoParaData(d).getDay()]
}

async function naoVou(a: { slotId: string | null; data: string; hora: string }) {
  if (!a.slotId) return
  const { error } = await supabase.from('slot_exceptions').insert({ slot_id: a.slotId, on_date: a.data, reason: 'Aluno avisou que não vai' })
  if (error) return mostrar(friendlyError(error))
  await refresh()
  mostrar('Pronto, seu personal foi avisado', async () => {
    await supabase.from('slot_exceptions').delete().eq('slot_id', a.slotId!).eq('on_date', a.data)
    await refresh()
  })
}
</script>

<template>
  <div v-if="mostraPlano || aulas?.length" class="flex flex-col gap-[22px]">
  <section v-if="mostraPlano && plano && s" class="flex flex-col gap-3.5 rounded-[24px] border bg-card p-[18px]" :class="s.key === 'ok' ? 'border-line' : 'border-orange'">
    <div class="flex items-center justify-between gap-3">
      <span class="text-xs font-bold tracking-[.08em] uppercase" :style="{ color: COR_SITUACAO[s.key] }">
        {{ s.key === 'bad' ? (s.vencimento ? `Seu plano venceu em ${dataCurta(s.vencimento)}` : 'Pagamento pendente') : s.dias === 0 ? 'Seu plano vence hoje' : `Seu plano vence em ${s.dias} dia${s.dias === 1 ? '' : 's'}` }}
      </span>
      <span v-if="s.vencimento" class="text-xs text-muted">{{ dataCurta(s.vencimento) }}</span>
    </div>
    <div class="flex flex-col">
      <span class="font-display text-[26px] font-bold">{{ brl(plano.amount, false) }}</span>
      <span class="text-sm text-muted">{{ plano.plan_name }}{{ plano.method ? ` · ${plano.method}` : '' }}</span>
    </div>
    <div v-if="plano.pix_key && s.key !== 'ok'" class="flex items-center gap-2.5 rounded-[16px] bg-raised p-3">
      <span class="flex min-w-0 flex-1 flex-col">
        <span class="text-[11px] font-bold tracking-[.06em] text-faint uppercase">Chave Pix</span>
        <span class="truncate text-sm font-semibold">{{ plano.pix_key }}</span>
      </span>
      <button type="button" class="min-h-10 shrink-0 rounded-[12px] bg-lime px-3.5 text-sm font-extrabold text-ink" @click="copiarPix">
        {{ copiado ? 'Copiado' : 'Copiar' }}
      </button>
    </div>
  </section>

  <section v-if="aulas?.length" class="flex flex-col gap-2">
    <h2 class="font-display text-lg font-semibold">Suas próximas aulas</h2>
    <div v-for="a in aulas" :key="a.chave" class="flex items-center gap-3 rounded-[18px] bg-card px-3.5 py-3">
      <span class="flex size-11 shrink-0 flex-col items-center justify-center rounded-[14px] bg-raised text-[11px] font-extrabold" :class="a.desmarcada ? 'text-faint' : 'text-lime'">
        {{ quando(a.data) }}
      </span>
      <span class="flex min-w-0 flex-1 flex-col gap-0.5">
        <span class="text-sm font-semibold" :class="a.desmarcada ? 'text-faint line-through' : ''">{{ dataCurta(a.data) }} às {{ a.hora }}</span>
        <span class="text-xs text-muted">{{ a.desmarcada ? 'Você avisou que não vai' : a.extra ?? 'Aula da semana' }}</span>
      </span>
      <button v-if="a.slotId && !a.desmarcada" type="button" class="btn-ghost min-h-9 text-xs" @click="naoVou(a)">Não vou</button>
    </div>
  </section>
  </div>
</template>

<!--
  Registrar ou editar um pagamento. Já abre preenchido (hoje, valor e forma
  do plano): no dia a dia é só tocar em Salvar.
-->
<script setup lang="ts">
import type { Database } from '~/types/database.types'
import type { Pagamento } from '~/composables/useCobranca'

const props = defineProps<{
  organizationId: string
  aluno: { id: string; nome: string; valor: number; forma: string | null; planoDias: number | null }
  /** Quando vem, edita esse pagamento em vez de criar um novo. */
  pagamento?: Pagamento | null
}>()
const emit = defineEmits<{ close: []; saved: [] }>()

const supabase = useSupabaseClient<Database>()
const { mostrar } = useAviso()

const hoje = hojeIso()
const data = ref(props.pagamento?.paid_on ?? hoje)
const valor = ref<number | null>(props.pagamento ? Number(props.pagamento.amount) : props.aluno.valor || null)
const forma = ref(props.pagamento?.method ?? props.aluno.forma ?? 'Pix')
const salvando = ref(false)
const erro = ref('')

const proximoVencimento = computed(() => {
  if (!props.aluno.planoDias || !data.value) return null
  return dataBr(somaDias(data.value, props.aluno.planoDias))
})

async function salvar() {
  erro.value = ''
  if (!data.value || data.value > hoje) {
    erro.value = 'A data do pagamento não pode ser no futuro.'
    return
  }
  if (!valor.value || valor.value <= 0) {
    erro.value = 'Coloque o valor recebido.'
    return
  }
  salvando.value = true
  if (props.pagamento) {
    const { error } = await supabase.from('payments')
      .update({ paid_on: data.value, amount: valor.value, method: forma.value })
      .eq('id', props.pagamento.id)
    salvando.value = false
    if (error) return (erro.value = friendlyError(error))
    mostrar('Pagamento atualizado')
  } else {
    const { data: novo, error } = await supabase.from('payments')
      .insert({ organization_id: props.organizationId, student_id: props.aluno.id, paid_on: data.value, amount: valor.value, method: forma.value })
      .select('id').single()
    salvando.value = false
    if (error) return (erro.value = friendlyError(error))
    const primeiro = props.aluno.nome.split(' ')[0]
    mostrar(`Pagamento de ${primeiro} registrado`, async () => {
      await supabase.from('payments').delete().eq('id', novo.id)
      await refreshNuxtData()
    })
  }
  emit('saved')
  emit('close')
}

async function excluir() {
  if (!props.pagamento) return
  const p = props.pagamento
  const { error } = await supabase.from('payments').delete().eq('id', p.id)
  if (error) return (erro.value = friendlyError(error))
  mostrar('Pagamento excluído', async () => {
    await supabase.from('payments').insert({
      organization_id: p.organization_id, student_id: p.student_id!, paid_on: p.paid_on, amount: p.amount, method: p.method,
    })
    await refreshNuxtData()
  })
  emit('saved')
  emit('close')
}
</script>

<template>
  <BottomSheet :title="pagamento ? 'Editar pagamento' : 'Registrar pagamento'" :subtitle="aluno.nome" @close="emit('close')">
    <form class="flex flex-col gap-4" @submit.prevent="salvar">
      <div class="grid grid-cols-2 gap-2.5">
        <div class="flex flex-col gap-1.5">
          <label for="pg-data" class="text-xs font-bold tracking-[.06em] text-faint uppercase">Data</label>
          <input id="pg-data" v-model="data" type="date" :max="hoje" class="field h-12" required>
        </div>
        <div class="flex flex-col gap-1.5">
          <label for="pg-valor" class="text-xs font-bold tracking-[.06em] text-faint uppercase">Valor (R$)</label>
          <input id="pg-valor" v-model.number="valor" type="number" inputmode="decimal" min="0" step="0.01" class="field h-12" required>
        </div>
      </div>
      <fieldset class="flex flex-col gap-1.5">
        <legend class="mb-1.5 text-xs font-bold tracking-[.06em] text-faint uppercase">Forma</legend>
        <div class="flex flex-wrap gap-2">
          <button
            v-for="f in FORMAS_PAGAMENTO"
            :key="f"
            type="button"
            class="min-h-10 rounded-full px-4 text-sm font-bold transition"
            :class="forma === f ? 'bg-lime text-ink' : 'border border-line bg-card text-text'"
            :aria-pressed="forma === f"
            @click="forma = f"
          >
            {{ f }}
          </button>
        </div>
      </fieldset>
      <p v-if="proximoVencimento" class="text-sm text-muted">Próximo vencimento: <strong class="text-text">{{ proximoVencimento }}</strong></p>
      <p v-if="erro" class="text-sm text-danger" role="alert">{{ erro }}</p>
      <button type="submit" class="btn-primary" :disabled="salvando">{{ salvando ? 'Salvando…' : 'Salvar' }}</button>
      <button v-if="pagamento" type="button" class="flex min-h-11 items-center justify-center gap-1.5 text-sm font-semibold text-danger" @click="excluir">
        <AppIcon name="trash" :size="16" /> Excluir pagamento
      </button>
    </form>
  </BottomSheet>
</template>

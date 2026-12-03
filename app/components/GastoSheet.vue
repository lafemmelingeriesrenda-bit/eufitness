<!-- Lançar, editar ou excluir um gasto variável (o que não é custo fixo). -->
<script setup lang="ts">
import type { Database } from '~/types/database.types'

type Gasto = Database['public']['Tables']['expenses']['Row']

const props = defineProps<{ organizationId: string; gasto?: Gasto | null }>()
const emit = defineEmits<{ close: []; saved: [] }>()

const supabase = useSupabaseClient<Database>()
const { mostrar } = useAviso()

const descricao = ref(props.gasto?.description ?? '')
const data = ref(props.gasto?.spent_on ?? hojeIso())
const valor = ref<number | null>(props.gasto ? Number(props.gasto.amount) : null)
const salvando = ref(false)
const erro = ref('')

async function salvar() {
  erro.value = ''
  if (!descricao.value.trim()) return (erro.value = 'Diga o que foi o gasto.')
  if (!valor.value || valor.value <= 0) return (erro.value = 'Coloque o valor.')
  salvando.value = true
  const campos = { description: descricao.value.trim(), spent_on: data.value, amount: valor.value }
  const { error } = props.gasto
    ? await supabase.from('expenses').update(campos).eq('id', props.gasto.id)
    : await supabase.from('expenses').insert({ ...campos, organization_id: props.organizationId })
  salvando.value = false
  if (error) return (erro.value = friendlyError(error))
  mostrar(props.gasto ? 'Gasto atualizado' : 'Gasto lançado')
  emit('saved')
  emit('close')
}

async function excluir() {
  if (!props.gasto) return
  const g = props.gasto
  const { error } = await supabase.from('expenses').delete().eq('id', g.id)
  if (error) return (erro.value = friendlyError(error))
  mostrar('Gasto excluído', async () => {
    await supabase.from('expenses').insert({ organization_id: g.organization_id, spent_on: g.spent_on, description: g.description, amount: g.amount })
    await refreshNuxtData()
  })
  emit('saved')
  emit('close')
}
</script>

<template>
  <BottomSheet :title="gasto ? 'Editar gasto' : 'Novo gasto'" subtitle="Gastos que mudam de mês a mês. Abatem do lucro." @close="emit('close')">
    <form class="flex flex-col gap-4" @submit.prevent="salvar">
      <div class="flex flex-col gap-1.5">
        <label for="gs-desc" class="text-xs font-bold tracking-[.06em] text-faint uppercase">Descrição</label>
        <input id="gs-desc" v-model="descricao" maxlength="60" class="field h-12" placeholder="Ex.: elásticos, aluguel de espaço" required>
      </div>
      <div class="grid grid-cols-2 gap-2.5">
        <div class="flex flex-col gap-1.5">
          <label for="gs-data" class="text-xs font-bold tracking-[.06em] text-faint uppercase">Data</label>
          <input id="gs-data" v-model="data" type="date" class="field h-12" required>
        </div>
        <div class="flex flex-col gap-1.5">
          <label for="gs-valor" class="text-xs font-bold tracking-[.06em] text-faint uppercase">Valor (R$)</label>
          <input id="gs-valor" v-model.number="valor" type="number" inputmode="decimal" min="0" step="0.01" class="field h-12" required>
        </div>
      </div>
      <p v-if="erro" class="text-sm text-danger" role="alert">{{ erro }}</p>
      <button type="submit" class="btn-primary" :disabled="salvando">{{ salvando ? 'Salvando…' : 'Salvar' }}</button>
      <button v-if="gasto" type="button" class="flex min-h-11 items-center justify-center gap-1.5 text-sm font-semibold text-danger" @click="excluir">
        <AppIcon name="trash" :size="16" /> Excluir gasto
      </button>
    </form>
  </BottomSheet>
</template>

<!-- Plano de cobrança de um aluno: plano, valor, forma de pagamento e observações. -->
<script setup lang="ts">
import type { Database } from '~/types/database.types'
import type { AlunoCobranca, PlanoCobranca } from '~/composables/useCobranca'

const props = defineProps<{ organizationId: string; aluno: AlunoCobranca; planos: PlanoCobranca[] }>()
const emit = defineEmits<{ close: []; saved: [] }>()

const supabase = useSupabaseClient<Database>()
const { mostrar } = useAviso()

const planoId = ref(props.aluno.planoId ?? props.planos.find((p) => p.name === 'Mensal')?.id ?? props.planos[0]?.id ?? null)
const valor = ref<number | null>(props.aluno.valor || null)
const forma = ref(props.aluno.forma ?? 'Pix')
const obs = ref(props.aluno.obs ?? '')
const salvando = ref(false)
const erro = ref('')

const diasTexto = (d: number) => (d === 0 ? 'sem vencimento' : `${d} dias`)

async function salvar() {
  erro.value = ''
  if (valor.value === null || valor.value < 0) return (erro.value = 'Coloque o valor do plano.')
  salvando.value = true
  const { error } = await supabase.from('student_billing').upsert({
    organization_id: props.organizationId,
    student_id: props.aluno.id,
    plan_id: planoId.value,
    amount: valor.value,
    method: forma.value,
    notes: obs.value.trim() || null,
  })
  salvando.value = false
  if (error) return (erro.value = friendlyError(error))
  mostrar('Plano salvo')
  emit('saved')
  emit('close')
}
</script>

<template>
  <BottomSheet title="Plano do aluno" :subtitle="aluno.nome" @close="emit('close')">
    <form class="flex flex-col gap-4" @submit.prevent="salvar">
      <fieldset class="flex flex-col gap-1.5">
        <legend class="mb-1.5 text-xs font-bold tracking-[.06em] text-faint uppercase">Plano</legend>
        <div class="grid grid-cols-2 gap-2">
          <button
            v-for="p in planos"
            :key="p.id"
            type="button"
            class="flex min-h-14 flex-col items-start justify-center rounded-[16px] px-3.5 text-left transition"
            :class="planoId === p.id ? 'bg-lime text-ink' : 'border border-line bg-card'"
            :aria-pressed="planoId === p.id"
            @click="planoId = p.id"
          >
            <span class="text-sm font-bold">{{ p.name }}</span>
            <span class="text-xs" :class="planoId === p.id ? 'opacity-70' : 'text-muted'">{{ diasTexto(p.days) }}</span>
          </button>
        </div>
      </fieldset>
      <div class="flex flex-col gap-1.5">
        <label for="pl-valor" class="text-xs font-bold tracking-[.06em] text-faint uppercase">Valor (R$)</label>
        <input id="pl-valor" v-model.number="valor" type="number" inputmode="decimal" min="0" step="0.01" class="field h-12" placeholder="250" required>
      </div>
      <fieldset class="flex flex-col gap-1.5">
        <legend class="mb-1.5 text-xs font-bold tracking-[.06em] text-faint uppercase">Forma de pagamento</legend>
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
      <div class="flex flex-col gap-1.5">
        <label for="pl-obs" class="text-xs font-bold tracking-[.06em] text-faint uppercase">Observações</label>
        <textarea id="pl-obs" v-model="obs" rows="2" maxlength="500" class="field h-auto py-3" placeholder="Ex.: paga todo dia 10" />
      </div>
      <p v-if="erro" class="text-sm text-danger" role="alert">{{ erro }}</p>
      <button type="submit" class="btn-primary" :disabled="salvando">{{ salvando ? 'Salvando…' : 'Salvar plano' }}</button>
    </form>
  </BottomSheet>
</template>

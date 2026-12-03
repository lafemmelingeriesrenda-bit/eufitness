<!--
  Ajustes da cobrança da assessoria (só o admin): chave Pix, mensagem de
  cobrança, custo fixo do mês e os planos com o prazo de cada um.
-->
<script setup lang="ts">
import type { Database } from '~/types/database.types'
import type { Ajustes, PlanoCobranca } from '~/composables/useCobranca'

const props = defineProps<{ organizationId: string; ajustes: Ajustes | null; planos: PlanoCobranca[] }>()
const emit = defineEmits<{ close: []; saved: [] }>()

const supabase = useSupabaseClient<Database>()
const { mostrar } = useAviso()

const pix = ref(props.ajustes?.pix_key ?? '')
const mensagem = ref(props.ajustes?.charge_message || MENSAGEM_PADRAO)
const custo = ref<number | null>(props.ajustes ? Number(props.ajustes.fixed_cost) : 0)
type Linha = { id: string | null; name: string; days: number | null }
const planos = ref<Linha[]>(props.planos.map((p) => ({ id: p.id, name: p.name, days: p.days })))
const removidos = ref<string[]>([])
const salvando = ref(false)
const erro = ref('')

function remover(i: number) {
  const p = planos.value[i]!
  if (p.id) removidos.value.push(p.id)
  planos.value.splice(i, 1)
}

async function salvar() {
  erro.value = ''
  const validos = planos.value.filter((p) => p.name.trim())
  if (validos.some((p) => p.days === null || p.days < 0)) return (erro.value = 'Coloque quantos dias dura cada plano (0 = avulso, sem vencimento).')
  salvando.value = true
  const { error } = await supabase.from('billing_settings').upsert({
    organization_id: props.organizationId,
    pix_key: pix.value.trim() || null,
    charge_message: mensagem.value.trim() === MENSAGEM_PADRAO ? null : mensagem.value.trim() || null,
    fixed_cost: custo.value ?? 0,
  })
  if (error) {
    salvando.value = false
    return (erro.value = friendlyError(error))
  }
  for (const id of removidos.value) {
    const { error: e } = await supabase.from('billing_plans').delete().eq('id', id)
    if (e) erro.value = friendlyError(e)
  }
  for (const p of validos) {
    const campos = { name: p.name.trim(), days: p.days ?? 30 }
    const { error: e } = p.id
      ? await supabase.from('billing_plans').update(campos).eq('id', p.id)
      : await supabase.from('billing_plans').insert({ ...campos, organization_id: props.organizationId })
    if (e) erro.value = /duplicate|unique/i.test(e.message) ? `Já existe um plano chamado ${campos.name}.` : friendlyError(e)
  }
  salvando.value = false
  if (erro.value) return
  mostrar('Ajustes salvos')
  emit('saved')
  emit('close')
}
</script>

<template>
  <BottomSheet title="Ajustes da cobrança" subtitle="Você mexe aqui uma vez só" @close="emit('close')">
    <form class="flex flex-col gap-4" @submit.prevent="salvar">
      <div class="flex flex-col gap-1.5">
        <label for="aj-pix" class="text-xs font-bold tracking-[.06em] text-faint uppercase">Sua chave Pix</label>
        <input id="aj-pix" v-model="pix" maxlength="120" autocapitalize="none" class="field h-12" placeholder="CPF, e-mail, celular ou chave aleatória">
        <p class="text-xs text-faint">Vai na mensagem de cobrança e aparece para o aluno no app dele.</p>
      </div>

      <div class="flex flex-col gap-1.5">
        <label for="aj-msg" class="text-xs font-bold tracking-[.06em] text-faint uppercase">Mensagem de cobrança</label>
        <textarea id="aj-msg" v-model="mensagem" rows="5" maxlength="600" class="field h-auto py-3 text-[15px]" />
        <p class="text-xs text-faint">
          O app troca <strong class="text-muted">{nome}</strong>, <strong class="text-muted">{vencimento}</strong>, <strong class="text-muted">{valor}</strong>,
          <strong class="text-muted">{pix}</strong> e <strong class="text-muted">{meu_nome}</strong> pelos dados de cada aluno.
        </p>
        <button type="button" class="self-start text-xs text-muted underline-offset-4 hover:underline" @click="mensagem = MENSAGEM_PADRAO">Voltar à mensagem padrão</button>
      </div>

      <div class="flex flex-col gap-1.5">
        <label for="aj-custo" class="text-xs font-bold tracking-[.06em] text-faint uppercase">Custo fixo por mês (R$)</label>
        <input id="aj-custo" v-model.number="custo" type="number" inputmode="decimal" min="0" step="0.01" class="field h-12">
        <p class="text-xs text-faint">Aluguel de espaço, transporte, apps. No mês atual entra só a parte dos dias que já passaram.</p>
      </div>

      <fieldset class="flex flex-col gap-2">
        <legend class="mb-1 text-xs font-bold tracking-[.06em] text-faint uppercase">Planos e prazo</legend>
        <div v-for="(p, i) in planos" :key="p.id ?? `novo-${i}`" class="flex items-center gap-2">
          <label :for="`aj-pn-${i}`" class="sr-only">Nome do plano</label>
          <input :id="`aj-pn-${i}`" v-model="p.name" maxlength="30" class="field h-12 flex-1" placeholder="Ex.: Bimestral">
          <label :for="`aj-pd-${i}`" class="sr-only">Dias de duração</label>
          <input :id="`aj-pd-${i}`" v-model.number="p.days" type="number" inputmode="numeric" min="0" max="3650" class="field h-12 w-24" placeholder="dias">
          <button type="button" :aria-label="`Remover o plano ${p.name}`" class="flex size-11 shrink-0 items-center justify-center rounded-full border border-line text-muted" @click="remover(i)">
            <AppIcon name="x" :size="16" />
          </button>
        </div>
        <button type="button" class="btn-ghost self-start" @click="planos.push({ id: null, name: '', days: 30 })"><AppIcon name="plus" :size="16" /> Adicionar plano</button>
        <p class="text-xs text-faint">Prazo em dias. 0 = avulso, sem vencimento. Remover um plano deixa os alunos dele sem plano.</p>
      </fieldset>

      <p v-if="erro" class="text-sm text-danger" role="alert">{{ erro }}</p>
      <button type="submit" class="btn-primary" :disabled="salvando">{{ salvando ? 'Salvando…' : 'Salvar ajustes' }}</button>
    </form>
  </BottomSheet>
</template>

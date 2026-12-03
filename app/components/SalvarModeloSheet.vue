<!-- Guardar o treino atual como modelo da assessoria, para usar com outros alunos. -->
<script setup lang="ts">
import type { Database, Json } from '~/types/database.types'

const props = defineProps<{ organizationId: string; treino: Treino; perfil: PerfilAluno | null; nomeSugerido: string }>()
const emit = defineEmits<{ close: [] }>()

const supabase = useSupabaseClient<Database>()
const { mostrar } = useAviso()

const nome = ref(props.nomeSugerido)
const descricao = ref('')
const objetivo = ref<Objetivo | null>(props.perfil?.goal ?? null)
const nivel = ref<Nivel | null>(props.perfil?.experience ?? null)
const local = ref<Local | null>(props.perfil?.training_place ?? null)
const salvando = ref(false)
const erro = ref('')

const opcoes = (r: Record<string, string>) => Object.entries(r).map(([v, l]) => ({ v, l }))
/** Etiquetas para o modelo aparecer em "Combinam com". Tocar de novo desmarca. */
const grupos = [
  { t: 'Objetivo', o: opcoes(objetivoLabel), ref: objetivo },
  { t: 'Nível', o: opcoes(nivelModeloLabel), ref: nivel },
  { t: 'Local', o: opcoes(localLabel), ref: local },
] as unknown as { t: string; o: { v: string; l: string }[]; ref: Ref<string | null> }[]
const alternar = (r: Ref<string | null>, v: string) => (r.value = r.value === v ? null : v)

async function salvar() {
  erro.value = ''
  if (nome.value.trim().length < 2) return (erro.value = 'Dê um nome ao modelo.')
  // O modelo não leva nada que seja só deste aluno.
  const content: Treino = { ...JSON.parse(JSON.stringify(props.treino)), alertas_para_profissional: [] }
  for (const dia of content.dias) dia.exercicios = dia.exercicios.filter((ex) => ex.nome.trim())
  content.orientacoes = content.orientacoes.map((o) => o.trim()).filter(Boolean)
  salvando.value = true
  const { error } = await supabase.from('plan_templates').insert({
    organization_id: props.organizationId,
    kind: 'treino',
    name: nome.value.trim(),
    description: descricao.value.trim() || null,
    goal: objetivo.value,
    experience: nivel.value,
    days_per_week: content.dias.length || null,
    place: local.value,
    content: content as unknown as Json,
  })
  salvando.value = false
  if (error) return (erro.value = friendlyError(error))
  mostrar('Modelo salvo')
  emit('close')
}
</script>

<template>
  <BottomSheet title="Salvar como modelo" subtitle="Fica disponível para os profissionais da sua assessoria" @close="emit('close')">
    <form class="flex flex-col gap-4" @submit.prevent="salvar">
      <div class="flex flex-col gap-1.5">
        <label for="modelo-nome" class="text-sm font-semibold text-muted">Nome</label>
        <input id="modelo-nome" v-model="nome" class="field" maxlength="60" placeholder="Ex.: Hipertrofia ABC – feminino">
      </div>
      <div class="flex flex-col gap-1.5">
        <label for="modelo-desc" class="text-sm font-semibold text-muted">Para quem é <span class="font-normal text-faint">(opcional)</span></label>
        <input id="modelo-desc" v-model="descricao" class="field" maxlength="200" placeholder="Ex.: Iniciantes com pouco tempo">
      </div>

      <fieldset v-for="g in grupos" :key="g.t" class="flex flex-col gap-1.5">
        <legend class="mb-1.5 text-xs font-bold tracking-[.06em] text-faint uppercase">{{ g.t }}</legend>
        <div class="flex flex-wrap gap-2">
          <button
            v-for="op in g.o"
            :key="op.v"
            type="button"
            class="rounded-full px-3.5 py-1.5 text-sm font-semibold"
            :class="g.ref.value === op.v ? 'bg-lime text-ink' : 'border border-line bg-card text-muted'"
            :aria-pressed="g.ref.value === op.v"
            @click="alternar(g.ref, op.v)"
          >{{ op.l }}</button>
        </div>
      </fieldset>

      <p class="text-xs text-muted">
        {{ treino.dias.length }} {{ treino.dias.length === 1 ? 'treino' : 'treinos' }} por semana.
        Os avisos para o profissional não vão para o modelo. Usar o modelo em outro aluno não muda este treino.
      </p>
      <p v-if="erro" class="text-sm text-danger" role="alert">{{ erro }}</p>
      <button type="submit" class="btn-primary" :disabled="salvando">{{ salvando ? 'Salvando…' : 'Salvar modelo' }}</button>
    </form>
  </BottomSheet>
</template>

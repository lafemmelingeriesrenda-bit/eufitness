<!--
  Marcar aula: horário fixo da semana (repete toda semana) ou só um dia
  (reposição ou aula avulsa). Com `slot`, edita ou remove um horário fixo.
-->
<script setup lang="ts">
import type { Database } from '~/types/database.types'

type Slot = Database['public']['Tables']['schedule_slots']['Row']

const props = defineProps<{
  organizationId: string
  alunos: { id: string; nome: string }[]
  /** Data sugerida (dia selecionado na agenda). */
  data: string
  slot?: Slot | null
}>()
const emit = defineEmits<{ close: []; saved: [] }>()

const supabase = useSupabaseClient<Database>()
const { me } = useMe()
const { mostrar } = useAviso()

const tipo = ref<'fixo' | 'extra'>('fixo')
const extraKind = ref<'reposicao' | 'avulsa'>('reposicao')
const alunoId = ref(props.slot?.student_id ?? props.alunos[0]?.id ?? '')
const weekday = ref(props.slot?.weekday ?? isoParaData(props.data).getDay())
const dia = ref(props.data)
const horaAula = ref(props.slot ? hora(props.slot.starts_at) : '07:00')
const salvando = ref(false)
const erro = ref('')

async function salvar() {
  erro.value = ''
  if (!alunoId.value) return (erro.value = 'Escolha o aluno.')
  salvando.value = true
  const base = { organization_id: props.organizationId, professional_id: me.value!.profile.id, student_id: alunoId.value }
  let error
  if (props.slot) {
    ;({ error } = await supabase.from('schedule_slots')
      .update({ weekday: weekday.value, starts_at: horaAula.value, student_id: alunoId.value })
      .eq('id', props.slot.id))
  } else if (tipo.value === 'fixo') {
    ;({ error } = await supabase.from('schedule_slots').insert({ ...base, weekday: weekday.value, starts_at: horaAula.value }))
  } else {
    ;({ error } = await supabase.from('extra_sessions').insert({ ...base, on_date: dia.value, starts_at: horaAula.value, kind: extraKind.value }))
  }
  salvando.value = false
  if (error) return (erro.value = friendlyError(error))
  mostrar(props.slot ? 'Horário atualizado' : tipo.value === 'fixo' ? `${todoDia(weekday.value)} às ${horaAula.value}` : 'Aula marcada')
  emit('saved')
  emit('close')
}

async function remover() {
  if (!props.slot) return
  const s = props.slot
  const { error } = await supabase.from('schedule_slots').delete().eq('id', s.id)
  if (error) return (erro.value = friendlyError(error))
  mostrar('Horário removido da agenda', async () => {
    await supabase.from('schedule_slots').insert({
      organization_id: s.organization_id, professional_id: s.professional_id, student_id: s.student_id, weekday: s.weekday, starts_at: s.starts_at,
    })
    await refreshNuxtData()
  })
  emit('saved')
  emit('close')
}
</script>

<template>
  <BottomSheet :title="slot ? 'Editar horário' : 'Marcar aula'" :subtitle="slot ? 'Horário fixo da semana' : null" @close="emit('close')">
    <form class="flex flex-col gap-4" @submit.prevent="salvar">
      <div v-if="!slot" class="grid grid-cols-2 gap-1.5 rounded-full bg-card p-1.5">
        <button
          v-for="o in ([['fixo', 'Toda semana'], ['extra', 'Só um dia']] as const)"
          :key="o[0]"
          type="button"
          class="min-h-11 rounded-full text-sm font-bold transition"
          :class="tipo === o[0] ? 'bg-lime text-ink' : 'text-muted'"
          :aria-pressed="tipo === o[0]"
          @click="tipo = o[0]"
        >
          {{ o[1] }}
        </button>
      </div>

      <div class="flex flex-col gap-1.5">
        <label for="hr-aluno" class="text-xs font-bold tracking-[.06em] text-faint uppercase">Aluno</label>
        <select id="hr-aluno" v-model="alunoId" class="field h-12" required>
          <option v-for="a in alunos" :key="a.id" :value="a.id">{{ a.nome }}</option>
        </select>
        <p v-if="!alunos.length" class="text-sm text-muted">Você ainda não tem alunos ativos.</p>
      </div>

      <div class="grid grid-cols-2 gap-2.5">
        <div v-if="slot || tipo === 'fixo'" class="flex flex-col gap-1.5">
          <label for="hr-dia" class="text-xs font-bold tracking-[.06em] text-faint uppercase">Dia da semana</label>
          <select id="hr-dia" v-model.number="weekday" class="field h-12">
            <option v-for="d in ORDEM_SEMANA" :key="d" :value="d">{{ DIAS_SEMANA[d] }}</option>
          </select>
        </div>
        <div v-else class="flex flex-col gap-1.5">
          <label for="hr-data" class="text-xs font-bold tracking-[.06em] text-faint uppercase">Data</label>
          <input id="hr-data" v-model="dia" type="date" class="field h-12" required>
        </div>
        <div class="flex flex-col gap-1.5">
          <label for="hr-hora" class="text-xs font-bold tracking-[.06em] text-faint uppercase">Horário</label>
          <input id="hr-hora" v-model="horaAula" type="time" class="field h-12" required>
        </div>
      </div>

      <div v-if="!slot && tipo === 'extra'" class="flex gap-2">
        <button
          v-for="o in ([['reposicao', 'Reposição'], ['avulsa', 'Aula avulsa']] as const)"
          :key="o[0]"
          type="button"
          class="min-h-10 rounded-full px-4 text-sm font-bold transition"
          :class="extraKind === o[0] ? 'bg-violet text-ink' : 'border border-line bg-card'"
          :aria-pressed="extraKind === o[0]"
          @click="extraKind = o[0]"
        >
          {{ o[1] }}
        </button>
      </div>

      <p v-if="erro" class="text-sm text-danger" role="alert">{{ erro }}</p>
      <button type="submit" class="btn-primary" :disabled="salvando || !alunos.length">{{ salvando ? 'Salvando…' : 'Salvar' }}</button>
      <button v-if="slot" type="button" class="flex min-h-11 items-center justify-center gap-1.5 text-sm font-semibold text-danger" @click="remover">
        <AppIcon name="trash" :size="16" /> Remover da agenda
      </button>
    </form>
  </BottomSheet>
</template>

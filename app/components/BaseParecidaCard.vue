<!-- Treino vazio: sugere um treino parecido (aprovado pelo personal ou modelo) como ponto de partida. -->
<script setup lang="ts">
const props = defineProps<{
  bases: BaseParecida[]
  primeiroNome: string
  /** Dor ou condição do aluno, que a base não leva em conta. */
  cuidado: string | null
  busy: boolean
}>()
const emit = defineEmits<{ usar: [base: BaseParecida, ajustar: boolean]; verTodos: [] }>()

const i = ref(0)
const base = computed(() => props.bases[i.value % props.bases.length]!)
// Escolher na lista mostra a escolhida aqui.
function mostrar(b: BaseParecida) {
  const k = props.bases.findIndex((x) => x.tipo === b.tipo && x.id === b.id)
  if (k >= 0) i.value = k
}
defineExpose({ mostrar })

const grau = computed(() => Math.round(base.value.nota * 3.6))
const aviso = computed(() => {
  const partes: string[] = []
  if (base.value.diferentes.length) partes.push(`a base é ${base.value.diferentes.join(', ')}`)
  if (props.cuidado) partes.push(`${props.primeiroNome} tem: ${props.cuidado}`)
  return partes.length ? partes.join('; ') : ''
})
</script>

<template>
  <section class="flex flex-col gap-3 rounded-[22px] border border-lime/40 bg-card p-4">
    <div class="flex items-center justify-between gap-3">
      <span class="text-xs font-extrabold text-lime">Parecido com quem você já treina</span>
      <span v-if="bases.length > 1" class="shrink-0 text-[11px] font-bold text-muted">{{ (i % bases.length) + 1 }} de {{ bases.length }}</span>
    </div>

    <div class="flex items-center gap-3">
      <div class="flex size-[58px] shrink-0 items-center justify-center rounded-full" :style="{ background: `conic-gradient(var(--color-lime) ${grau}deg, var(--color-line) 0)` }">
        <span class="flex size-[46px] items-center justify-center rounded-full bg-card font-display text-sm font-bold">{{ base.nota }}%</span>
      </div>
      <div class="flex min-w-0 flex-col gap-1">
        <span class="font-display text-base leading-tight font-semibold">{{ base.titulo }}</span>
        <span class="text-xs text-muted">{{ base.origem }}</span>
      </div>
    </div>

    <div v-if="base.iguais.length" class="flex flex-wrap gap-1.5">
      <span v-for="c in base.iguais" :key="c" class="flex items-center gap-1 rounded-full bg-[rgba(198,244,50,0.12)] px-2.5 py-1 text-xs font-bold text-lime">
        <AppIcon name="check" :size="12" /> {{ c }}
      </span>
    </div>

    <div v-if="aviso" class="flex gap-2 rounded-[14px] border border-[rgba(255,138,61,0.35)] bg-[rgba(255,138,61,0.08)] px-3 py-2.5">
      <AppIcon name="alert" :size="16" class="mt-0.5 shrink-0 text-[#FFB98A]" />
      <p class="text-[13px] leading-snug"><strong class="text-[#FFB98A]">Diferente:</strong> {{ aviso }}.</p>
    </div>

    <ul class="flex flex-col gap-1.5">
      <li v-for="(d, k) in base.treino.dias" :key="k" class="flex items-center gap-2.5 text-[13px]">
        <span class="flex size-[26px] shrink-0 items-center justify-center rounded-lg bg-raised text-xs font-extrabold text-lime">{{ String.fromCharCode(65 + k) }}</span>
        <span class="min-w-0 flex-1 truncate font-semibold">{{ d.foco || d.nome }}</span>
        <span class="shrink-0 text-muted">{{ d.exercicios.length }} ex.</span>
      </li>
    </ul>

    <button type="button" class="flex h-12 items-center justify-center gap-2 rounded-[14px] bg-violet text-sm font-extrabold text-ink disabled:opacity-50" :disabled="busy" @click="emit('usar', base, true)">
      <AppIcon name="sparkle" :size="16" /> Usar e ajustar para {{ primeiroNome }}
    </button>
    <button type="button" class="flex h-11 items-center justify-center rounded-[14px] border border-line bg-raised text-sm font-bold disabled:opacity-50" :disabled="busy" @click="emit('usar', base, false)">
      Usar como está
    </button>
    <p class="text-center text-xs text-faint">Usar como está não gasta IA. Ajustar pede só as mudanças.</p>
    <div class="flex items-center justify-between">
      <button v-if="bases.length > 1" type="button" class="min-h-9 text-[13px] font-semibold text-muted underline underline-offset-4" @click="i++">Ver o próximo parecido</button>
      <span v-else />
      <button type="button" class="min-h-9 text-[13px] font-semibold text-muted underline-offset-4 hover:underline" @click="emit('verTodos')">Ver todos</button>
    </div>
  </section>
</template>

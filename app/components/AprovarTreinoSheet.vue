<!-- Aprovar o treino escolhendo quando começa e quando revisar. -->
<script setup lang="ts">
const props = defineProps<{ primeiroNome: string; semanasAnteriores?: number | null; enviando?: boolean }>()
const emit = defineEmits<{ close: []; aprovar: [inicio: string, revisao: string] }>()

const hoje = hojeIso()
const segunda = proximaSegunda(hoje)
const inicios = [
  { valor: hoje, label: 'Hoje' },
  { valor: segunda, label: 'Segunda' },
]
const inicio = ref(hoje)
const padrao = OPCOES_REVISAO_SEMANAS.find((n) => n === props.semanasAnteriores) ?? REVISAO_SEMANAS_PADRAO
const semanas = ref<number>(padrao)
const revisao = computed(() => somaDias(inicio.value, semanas.value * 7))
</script>

<template>
  <BottomSheet :title="`Enviar para ${primeiroNome}`" :subtitle="`${primeiroNome} recebe o treino no app. O anterior fica no histórico.`" @close="emit('close')">
    <fieldset class="flex flex-col gap-2">
      <legend class="mb-2 text-xs font-bold tracking-[.08em] text-muted uppercase">Começa</legend>
      <div class="grid grid-cols-2 gap-2">
        <button
          v-for="o in inicios"
          :key="o.valor"
          type="button"
          class="flex h-[52px] flex-col items-center justify-center rounded-[14px] border text-sm font-bold"
          :class="inicio === o.valor ? 'border-lime bg-lime text-ink' : 'border-line bg-card'"
          :aria-pressed="inicio === o.valor"
          @click="inicio = o.valor"
        >
          {{ o.label }}
          <span class="text-[11px] font-semibold opacity-75">{{ dataCurta(o.valor) }}</span>
        </button>
      </div>
    </fieldset>

    <fieldset class="flex flex-col gap-2">
      <legend class="mb-2 text-xs font-bold tracking-[.08em] text-muted uppercase">Revisar em</legend>
      <div class="grid grid-cols-4 gap-2">
        <button
          v-for="n in OPCOES_REVISAO_SEMANAS"
          :key="n"
          type="button"
          class="h-11 rounded-[14px] border text-sm font-extrabold"
          :class="semanas === n ? 'border-lime bg-lime text-ink' : 'border-line bg-card'"
          :aria-pressed="semanas === n"
          @click="semanas = n"
        >
          {{ n }} sem
        </button>
      </div>
    </fieldset>

    <div class="flex items-center gap-3 rounded-[16px] border border-line bg-ink px-3.5 py-3 text-sm">
      <AppIcon name="calendar" :size="20" class="shrink-0 text-lime" />
      <span>Próxima revisão: <strong class="text-lime">{{ diaEData(revisao) }}</strong></span>
    </div>

    <button type="button" class="btn-primary" :disabled="enviando" @click="emit('aprovar', inicio, revisao)">
      <AppIcon name="check" /> {{ enviando ? 'Enviando…' : 'Aprovar e enviar' }}
    </button>
  </BottomSheet>
</template>

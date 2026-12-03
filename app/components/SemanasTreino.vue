<!-- Barrinhas da validade do treino: "Semana 2 de 4" e a data da revisão. -->
<script setup lang="ts">
const props = defineProps<{ startsOn: string | null; reviewOn: string | null; cor?: string }>()

const hoje = hojeIso()
const s = computed(() => semanasDoPlano(props.startsOn, props.reviewOn, hoje))
const corCheia = computed(() => props.cor ?? '#C6F432')
</script>

<template>
  <div v-if="s" class="flex flex-col gap-2">
    <div class="grid gap-1" :style="{ gridTemplateColumns: `repeat(${s.total}, minmax(0, 1fr))` }" aria-hidden="true">
      <i v-for="n in s.total" :key="n" class="block h-1.5 rounded-full" :style="{ background: n <= s.atual ? corCheia : '#262B33' }" />
    </div>
    <div class="flex justify-between gap-3 text-xs font-semibold text-muted">
      <span>{{ s.comecou ? `Semana ${s.atual} de ${s.total}` : `Começa em ${dataCurta(startsOn!)}` }}</span>
      <span>desde {{ dataCurta(startsOn!) }}</span>
    </div>
  </div>
</template>

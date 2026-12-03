<!-- O que a IA mudou no último ajuste, com o motivo e Desfazer em cada mudança. -->
<script setup lang="ts">
const props = defineProps<{ mudancas: MudancaAplicada[]; primeiroNome: string; busy: boolean }>()
const emit = defineEmits<{ alternar: [indice: number] }>()

const ativas = computed(() => props.mudancas.filter((m) => !m.desfeita).length)
</script>

<template>
  <section class="flex flex-col gap-2.5 rounded-[22px] border border-violet-line bg-violet-deep p-4">
    <span class="flex items-center gap-1.5 text-[13px] font-extrabold text-violet-soft">
      <AppIcon name="sparkle" :size="15" class="text-violet" />
      {{ ativas === 1 ? `A IA ajustou 1 coisa para ${primeiroNome}` : `A IA ajustou ${ativas} coisas para ${primeiroNome}` }}
    </span>
    <div
      v-for="(m, k) in mudancas"
      :key="k"
      class="flex flex-col gap-1.5 rounded-[14px] bg-ink/55 px-3 py-2.5 transition"
      :class="m.desfeita ? 'opacity-50' : ''"
    >
      <div class="flex items-center justify-between gap-2">
        <span class="text-[11px] font-extrabold text-violet-soft uppercase">{{ m.dia }}</span>
        <button type="button" class="h-[30px] shrink-0 rounded-[9px] border border-violet-line px-2.5 text-xs font-bold text-violet-soft disabled:opacity-50" :disabled="busy" @click="emit('alternar', k)">
          {{ m.desfeita ? 'Refazer' : 'Desfazer' }}
        </button>
      </div>
      <p class="text-sm leading-snug font-bold">
        <template v-if="textoMudanca(m).de"><span class="text-muted line-through">{{ textoMudanca(m).de }}</span> <span class="text-violet">→</span> </template>
        <template v-else><span class="text-violet">+</span> </template>
        {{ textoMudanca(m).para }}
      </p>
      <p class="text-xs leading-snug text-violet-soft">{{ m.motivo }}</p>
    </div>
    <p class="text-xs text-muted">O resto ficou como estava.</p>
  </section>
</template>

<!-- Depois de aprovar: o personal repetiu a mesma troca em vários alunos. Vira regra do agente? -->
<script setup lang="ts">
defineProps<{ de: string; para: string; alunos: string[]; busy: boolean }>()
const emit = defineEmits<{ sim: []; casoACaso: []; agoraNao: [] }>()
</script>

<template>
  <section class="flex flex-col gap-3 rounded-[22px] border border-violet-line bg-violet-deep p-4">
    <span class="flex items-center gap-1.5 text-xs font-extrabold text-violet-soft">
      <AppIcon name="sparkle" :size="14" class="text-violet" /> O agente percebeu um padrão seu
    </span>
    <p class="font-display text-base leading-snug font-semibold">Você fez a mesma troca no treino de {{ alunos.length }} alunos</p>
    <div class="flex items-center gap-2 rounded-[14px] bg-ink/55 p-3">
      <span class="min-w-0 flex-1 text-sm font-semibold text-muted line-through">{{ de }}</span>
      <AppIcon name="arrow" :size="18" class="shrink-0 text-violet" />
      <span class="min-w-0 flex-1 text-right text-sm font-bold">{{ para }}</span>
    </div>
    <div class="flex flex-wrap gap-1.5">
      <span v-for="a in alunos" :key="a" class="rounded-lg bg-violet/35 px-2.5 py-1 text-[11px] font-bold">{{ a }}</span>
    </div>
    <p class="text-[13px] text-violet-soft">Quer que a IA já monte assim nos próximos treinos?</p>
    <button type="button" class="flex h-12 items-center justify-center rounded-[14px] bg-violet text-sm font-extrabold text-ink disabled:opacity-50" :disabled="busy" @click="emit('sim')">
      Sim, sempre usar {{ para }}
    </button>
    <div class="flex gap-2">
      <button type="button" class="h-11 flex-1 rounded-xl border border-violet-line text-[13px] font-bold disabled:opacity-50" :disabled="busy" @click="emit('casoACaso')">Foi caso a caso</button>
      <button type="button" class="h-11 flex-1 rounded-xl border border-violet-line text-[13px] font-bold" @click="emit('agoraNao')">Agora não</button>
    </div>
  </section>
</template>

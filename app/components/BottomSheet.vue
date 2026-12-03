<!-- Janela que sobe de baixo no celular e fica no centro no PC. -->
<script setup lang="ts">
defineProps<{ title: string; subtitle?: string | null }>()
const emit = defineEmits<{ close: [] }>()

function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape') emit('close')
}
</script>

<template>
  <div class="fixed inset-0 z-50 flex items-end justify-center bg-black/60 md:items-center md:p-6" @click.self="emit('close')" @keydown="onKey">
    <div
      class="flex max-h-[92dvh] w-full max-w-[480px] flex-col gap-4 overflow-y-auto rounded-t-[28px] border-t border-line bg-raised px-5 pt-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] md:rounded-[28px] md:border md:p-6"
      role="dialog"
      aria-modal="true"
      :aria-label="title"
    >
      <div class="flex items-start justify-between gap-3">
        <div class="flex min-w-0 flex-col gap-0.5">
          <h2 class="font-display text-lg font-semibold">{{ title }}</h2>
          <p v-if="subtitle" class="text-sm text-muted">{{ subtitle }}</p>
        </div>
        <button type="button" class="shrink-0 text-sm text-muted" @click="emit('close')">Fechar</button>
      </div>
      <slot />
    </div>
  </div>
</template>

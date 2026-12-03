<!-- Aviso que sobe no rodapé depois de uma ação, com "Desfazer" quando dá. -->
<script setup lang="ts">
const { aviso, desfazer } = useAviso()
</script>

<template>
  <Transition
    enter-from-class="translate-y-4 opacity-0"
    leave-to-class="translate-y-4 opacity-0"
    enter-active-class="transition duration-200"
    leave-active-class="transition duration-200"
  >
    <div
      v-if="aviso"
      :key="aviso.id"
      class="fixed inset-x-4 bottom-[calc(88px+env(safe-area-inset-bottom))] z-40 mx-auto flex max-w-[448px] items-center gap-3 rounded-[18px] bg-text px-4 py-3 text-ink shadow-2xl lg:bottom-6"
      role="status"
    >
      <span class="flex-1 text-sm font-bold">{{ aviso.texto }}</span>
      <button v-if="aviso.desfazer" type="button" class="min-h-9 rounded-[12px] bg-ink px-3 text-sm font-extrabold text-lime" @click="desfazer">
        Desfazer
      </button>
    </div>
  </Transition>
</template>

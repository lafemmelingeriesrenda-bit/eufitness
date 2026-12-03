<!-- Marca do Eu Fitness: anel de progresso (limão) com o ponto da IA (violeta).
     "claro" troca o anel para escuro, para usar sobre fundo claro. -->
<script setup lang="ts">
withDefaults(defineProps<{ size?: number; claro?: boolean }>(), { size: 24, claro: false })
</script>

<template>
  <svg :width="size" :height="size" viewBox="0 0 100 100" aria-hidden="true" class="shrink-0">
    <path d="M83.49 44.09 A34 34 0 1 1 55.90 16.52" fill="none" :stroke="claro ? '#0B0D10' : '#C6F432'" stroke-width="16" stroke-linecap="round" />
    <circle cx="74.04" cy="25.96" r="8" fill="#8B7CFF" />
  </svg>
</template>

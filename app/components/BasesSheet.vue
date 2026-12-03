<!-- Todos os treinos parecidos com o aluno, do mais parecido ao menos. -->
<script setup lang="ts">
const props = defineProps<{ bases: BaseParecida[]; primeiroNome: string }>()
const emit = defineEmits<{ close: []; escolher: [base: BaseParecida] }>()

const aba = ref<'todos' | 'aluno' | 'modelo'>('todos')
const abas = [
  { id: 'todos', nome: 'Todos' },
  { id: 'aluno', nome: 'Seus alunos' },
  { id: 'modelo', nome: 'Modelos' },
] as const
const lista = computed(() => props.bases.filter((b) => aba.value === 'todos' || b.tipo === aba.value))
</script>

<template>
  <BottomSheet title="Escolher a base" :subtitle="`Comparado com a anamnese de ${primeiroNome}`" @close="emit('close')">
    <div class="flex gap-1.5 rounded-[14px] border border-line bg-card p-1" role="tablist">
      <button
        v-for="a in abas"
        :key="a.id"
        type="button"
        role="tab"
        :aria-selected="aba === a.id"
        class="h-9 flex-1 rounded-[10px] text-[13px] font-bold"
        :class="aba === a.id ? 'bg-lime text-ink' : 'text-muted'"
        @click="aba = a.id"
      >
        {{ a.nome }}
      </button>
    </div>

    <ul v-if="lista.length" class="flex flex-col gap-2.5">
      <li v-for="b in lista" :key="`${b.tipo}-${b.id}`">
        <button type="button" class="flex w-full flex-col gap-2 rounded-[18px] border border-line bg-card px-3.5 py-3 text-left" @click="emit('escolher', b)">
          <span class="flex w-full items-center gap-3">
            <span class="w-12 shrink-0 font-display text-[15px] font-bold" :class="b.nota >= 85 ? 'text-lime' : 'text-lime-soft'">{{ b.nota }}%</span>
            <span class="flex min-w-0 flex-1 flex-col">
              <span class="truncate text-sm font-bold">{{ b.titulo }}</span>
              <span class="truncate text-xs text-muted">{{ b.origem }} · {{ b.treino.dias.length }} dias</span>
            </span>
            <AppIcon name="arrow" :size="18" class="shrink-0 text-muted" />
          </span>
          <span class="h-1 w-full rounded-full bg-line"><span class="block h-1 rounded-full bg-lime" :style="{ width: `${b.nota}%` }" /></span>
          <span v-if="b.diferentes.length" class="text-xs text-[#FFB98A]">Diferente: {{ b.diferentes.join(', ') }}</span>
        </button>
      </li>
    </ul>
    <p v-else class="py-6 text-center text-sm text-muted">Nada parecido aqui ainda.</p>
    <p class="text-center text-xs text-muted">Só aparecem treinos aprovados por você e modelos. {{ primeiroNome }} não vê de onde veio a base.</p>
  </BottomSheet>
</template>

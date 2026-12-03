<!-- Barra de abas do personal no celular (no PC quem faz esse papel é o AppSidebar). -->
<script setup lang="ts">
const route = useRoute()
const { me } = useMe()

const abas = [
  { to: '/personal', label: 'Painel', icon: 'users' },
  { to: '/agenda', label: 'Agenda', icon: 'calendar' },
  { to: '/financeiro', label: 'Financeiro', icon: 'chart' },
  { to: '/exercicios', label: 'Exercícios', icon: 'dumbbell' },
  { to: '/agente', label: 'Agente', icon: 'sparkle' },
] as const

const visivel = computed(() => me.value?.current?.role === 'personal' && abas.some((a) => ativa(a.to)))

function ativa(to: string) {
  if (to === '/personal' && route.path.startsWith('/alunos/') && route.path.split('/').length === 3) return true
  return route.path === to || route.path.startsWith(`${to}/`)
}
</script>

<template>
  <template v-if="visivel">
    <div class="h-[calc(76px+env(safe-area-inset-bottom))] lg:hidden" aria-hidden="true" />
    <nav
      class="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-deep/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
      aria-label="Menu"
    >
      <div class="mx-auto grid max-w-[480px] grid-cols-5 px-1.5 pt-2 pb-2.5">
        <NuxtLink
          v-for="a in abas"
          :key="a.to"
          :to="a.to"
          class="flex min-h-12 flex-col items-center gap-1 text-[11px] font-bold"
          :class="ativa(a.to) ? 'text-lime' : 'text-faint'"
          :aria-current="ativa(a.to) ? 'page' : undefined"
        >
          <span class="flex h-7 w-11 items-center justify-center rounded-full" :class="ativa(a.to) ? 'bg-[rgba(198,244,50,0.12)]' : ''">
            <AppIcon :name="a.icon" :size="20" />
          </span>
          {{ a.label }}
        </NuxtLink>
      </div>
    </nav>
  </template>
</template>

<!-- Ícones de traço simples usados nas telas. -->
<script setup lang="ts">
type IconName =
  | 'arrow' | 'plus' | 'users' | 'user' | 'logout' | 'copy' | 'check' | 'whatsapp' | 'sparkle' | 'leaf' | 'dumbbell'
  | 'back' | 'alert' | 'edit' | 'shield' | 'minus' | 'play' | 'info' | 'list' | 'clock' | 'flame' | 'x' | 'trophy'
  | 'calendar' | 'chart' | 'cash' | 'settings' | 'trash' | 'download'
defineProps<{ name: IconName; size?: number }>()
</script>

<template>
  <svg aria-hidden="true" :width="size ?? 20" :height="size ?? 20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
    <path v-if="name === 'arrow'" d="M5 12h14M13 6l6 6-6 6" />
    <path v-else-if="name === 'plus'" d="M12 5v14M5 12h14" />
    <template v-else-if="name === 'users'">
      <circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0" /><path d="M16 4.5a3.5 3.5 0 0 1 0 7M21.5 20a6.5 6.5 0 0 0-4-6" />
    </template>
    <template v-else-if="name === 'user'">
      <circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" />
    </template>
    <path v-else-if="name === 'logout'" d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10" />
    <template v-else-if="name === 'copy'">
      <rect x="8" y="8" width="12" height="12" rx="3" /><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" />
    </template>
    <path v-else-if="name === 'check'" d="M5 12.5l4.5 4.5L19 7.5" />
    <path v-else-if="name === 'whatsapp'" d="M4 20l1.3-4A8 8 0 1 1 8 18.7L4 20z" />
    <path v-else-if="name === 'sparkle'" d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3z" />
    <path v-else-if="name === 'leaf'" d="M5 19c0-8 5-14 15-14 0 10-6 15-14 15M5 19l7-7" />
    <path v-else-if="name === 'dumbbell'" d="M6 7v10M3 9.5v5M18 7v10M21 9.5v5M6 12h12" />
    <path v-else-if="name === 'back'" d="M15 18l-6-6 6-6" />
    <template v-else-if="name === 'alert'">
      <path d="M12 9v4M12 17h.01" /><path d="M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />
    </template>
    <path v-else-if="name === 'edit'" d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4" />
    <path v-else-if="name === 'shield'" d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6l8-3zM9 12l2 2 4-4" />
    <path v-else-if="name === 'minus'" d="M5 12h14" />
    <path v-else-if="name === 'play'" d="M8 5.5v13l11-6.5-11-6.5z" />
    <template v-else-if="name === 'info'">
      <circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" />
    </template>
    <path v-else-if="name === 'list'" d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01" />
    <template v-else-if="name === 'clock'">
      <circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" />
    </template>
    <path v-else-if="name === 'flame'" d="M12 21c4 0 7-2.8 7-6.8 0-3.6-2.6-6.2-4.4-8.7-.4 2-1.5 3.3-2.8 3.9C12 6.6 10.6 4.4 8.6 3c.2 3.4-3.6 6.3-3.6 11.2C5 18.2 8 21 12 21z" />
    <path v-else-if="name === 'x'" d="M6 6l12 12M18 6L6 18" />
    <template v-else-if="name === 'trophy'">
      <path d="M8 4h8v5a4 4 0 0 1-8 0V4zM8 6H4.5a3 3 0 0 0 3.5 4M16 6h3.5a3 3 0 0 1-3.5 4M12 13v4M8.5 20h7" />
    </template>
    <template v-else-if="name === 'calendar'">
      <rect x="3.5" y="5" width="17" height="15.5" rx="3" /><path d="M8 3v4M16 3v4M3.5 10h17M8 14h2M14 14h2M8 17.5h2" />
    </template>
    <path v-else-if="name === 'chart'" d="M4 20V11M10 20V5M16 20v-6M21 20H3" />
    <template v-else-if="name === 'cash'">
      <rect x="3" y="6" width="18" height="12" rx="3" /><circle cx="12" cy="12" r="2.6" />
    </template>
    <template v-else-if="name === 'settings'">
      <circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
    </template>
    <path v-else-if="name === 'trash'" d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13M10 11v5M14 11v5" />
    <path v-else-if="name === 'download'" d="M12 4v11M7 10.5l5 5 5-5M4.5 20h15" />
  </svg>
</template>

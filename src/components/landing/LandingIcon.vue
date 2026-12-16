<script setup lang="ts">
/**
 * Inline-SVG-Icons der Landingpage (Strichstil, 24er-Raster, Strichstaerke wie Token --ds-icon-stroke).
 * Bewusst ohne Icon-Font: keine zusaetzliche Abhaengigkeit, Farbe ueber currentColor.
 */
export type LandingIconName = 'play' | 'chevron' | 'arrow' | 'check'

withDefaults(defineProps<{ name: LandingIconName; size?: number; strokeWidth?: number }>(), {
  size: 24,
  strokeWidth: 1.75,
})
</script>

<template>
  <svg
    xmlns="http://www.w3.org/2000/svg"
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    :stroke-width="strokeWidth"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <template v-if="name === 'play'">
      <polygon points="5 3 19 12 5 21 5 3" />
    </template>
    <template v-else-if="name === 'chevron'">
      <polyline points="6 9 12 15 18 9" />
    </template>
    <template v-else-if="name === 'check'">
      <polyline points="20 6 9 17 4 12" />
    </template>
    <template v-else>
      <path d="M5 12h14" />
      <path d="m12 5 7 7-7 7" />
    </template>
  </svg>
</template>

/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** 'true' blendet die KI-Funktionen (Schreiben/Uebersetzen) ein. */
  readonly VITE_AI_ENABLED?: string
  /** Endpunkt des KI-Proxys (Standard: <base>api/ai). */
  readonly VITE_AI_ENDPOINT?: string
}

declare module '*.vue' {
  import type { DefineComponent } from 'vue'
  const component: DefineComponent<Record<string, unknown>, Record<string, unknown>, unknown>
  export default component
}

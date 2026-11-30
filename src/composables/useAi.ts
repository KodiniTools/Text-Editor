import { computed, readonly, ref } from 'vue'
import { AI_ENDPOINT } from '@/config/ai'
import { AiError, streamAi, type AiRequest, type AiResult } from '@/utils/aiClient'

/**
 * Zustand einer KI-Anfrage für das Panel: laufender Stream, Live-Text,
 * Fehler, Abbruch. Pro Aufruf von useAi() ein eigener Zustand (kein Singleton),
 * weil das Panel die einzige Nutzerin ist.
 */
export function useAi(endpoint: string = AI_ENDPOINT) {
  const running = ref(false)
  const output = ref('')
  const error = ref<AiError | null>(null)
  const truncated = ref(false)
  /** Es liegt ein fertiges Ergebnis vor (nicht abgebrochen, kein Fehler). */
  const hasResult = computed(() => !running.value && error.value === null && output.value !== '')

  let controller: AbortController | null = null

  /**
   * Startet eine Anfrage; eine laufende wird vorher abgebrochen.
   * `onDelta` bekommt zusaetzlich jeden Zwischenstand (Live-Schreiben ins Dokument).
   */
  async function run(
    request: AiRequest,
    opts: { onDelta?: (soFar: string) => void } = {},
  ): Promise<AiResult | null> {
    cancel()
    controller = new AbortController()
    const mine = controller
    running.value = true
    output.value = ''
    error.value = null
    truncated.value = false
    try {
      const result = await streamAi(request, {
        endpoint,
        signal: mine.signal,
        onDelta: (_chunk, soFar) => {
          if (controller !== mine) return
          output.value = soFar
          opts.onDelta?.(soFar)
        },
      })
      if (controller !== mine) return null
      output.value = result.text
      truncated.value = result.truncated
      return result
    } catch (err) {
      if (controller !== mine) return null
      const aiErr =
        err instanceof AiError
          ? err
          : new AiError('network', err instanceof Error ? err.message : '')
      // Abbruch durch den Nutzer ist kein Fehler; der Teiltext bleibt sichtbar.
      if (aiErr.code !== 'aborted') error.value = aiErr
      return null
    } finally {
      if (controller === mine) {
        running.value = false
        controller = null
      }
    }
  }

  function cancel(): void {
    if (controller) {
      controller.abort()
      controller = null
      running.value = false
    }
  }

  function reset(): void {
    cancel()
    output.value = ''
    error.value = null
    truncated.value = false
  }

  return {
    running: readonly(running),
    output: readonly(output),
    error: readonly(error),
    truncated: readonly(truncated),
    hasResult,
    run,
    cancel,
    reset,
  }
}

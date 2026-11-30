<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { useEditorStore } from '@/stores/editor'
import { useI18n } from '@/i18n'
import { useToast } from '@/composables/useToast'
import { useAi } from '@/composables/useAi'
import { AI_CSV_COLUMNS, AI_MAX_CHARS, AI_TARGET_LANGUAGES } from '@/config/ai'
import { plainToHtml } from '@/utils/richText'
import { downloadBlob } from '@/utils/files'
import type { AiAction, AiRequest } from '@/utils/aiClient'
import type { EditorApi, LiveInsertTarget, SelectionFormat } from '@/types'
import { UiButton, UiIconButton, UiSegmentedControl, UiSelect } from '@/components/ui'

/** Merkt sich den Schalter „Direkt ins Dokument“ (Standard: an). */
const AI_DIRECT_KEY = 'kodinitools-texteditor-ai-direct'
/** Merkt sich die zuletzt genutzten CSV-Spalten. */
const AI_CSV_COLUMNS_KEY = 'kodinitools-texteditor-ai-csv-columns'
function readCsvColumns(): string {
  try {
    return localStorage.getItem(AI_CSV_COLUMNS_KEY) ?? AI_CSV_COLUMNS
  } catch {
    return AI_CSV_COLUMNS
  }
}
function readDirectSetting(): boolean {
  try {
    return localStorage.getItem(AI_DIRECT_KEY) !== '0'
  } catch {
    return true
  }
}

/**
 * KI-Panel unter der Werkzeugleiste: „Schreiben“ (Anweisung auf Auswahl,
 * Dokument oder von null) und „Übersetzen“ (Auswahl oder Dokument in eine
 * Zielsprache). Die Antwort streamt live; danach lässt sie sich einfügen,
 * als Dokument übernehmen, als neues Dokument öffnen oder kopieren.
 */
const props = defineProps<{
  editor: EditorApi | null
  selection: SelectionFormat
  /** Vorbelegte Anweisung (z. B. Prompt aus dem Prompt-Studio). */
  initialInstruction?: string
}>()
const emit = defineEmits<{ close: [] }>()

const store = useEditorStore()
const { t, locale } = useI18n()
const { showToast } = useToast()
const ai = useAi()

const mode = ref<AiAction>('write')
const instruction = ref(props.initialInstruction ?? '')
/** Antwort live ins Dokument schreiben (Standard) statt in die Vorschau. */
const direct = ref(readDirectSetting())
watch(direct, (value) => {
  try {
    localStorage.setItem(AI_DIRECT_KEY, value ? '1' : '0')
  } catch {
    /* localStorage evtl. blockiert */
  }
})
const targetLanguage = ref(locale.value === 'en' ? 'Deutsch' : 'English')
/** CSV-Modus: gewuenschte Spalten (Semikolon-Liste). */
const csvColumns = ref(readCsvColumns())
watch(csvColumns, (value) => {
  try {
    localStorage.setItem(AI_CSV_COLUMNS_KEY, value)
  } catch {
    /* localStorage evtl. blockiert */
  }
})
const instructionInput = ref<HTMLTextAreaElement | null>(null)
const columnsInput = ref<HTMLInputElement | null>(null)

const modeOptions = computed(() => [
  { value: 'write', label: t.value.ai.modeWrite },
  { value: 'translate', label: t.value.ai.modeTranslate },
  { value: 'csv', label: t.value.ai.modeCsv },
])
/** CSV gehoert nicht ins Dokument: immer Vorschau, dann Download. */
const liveMode = computed(() => direct.value && mode.value !== 'csv')
const languageOptions = computed(() => AI_TARGET_LANGUAGES.map((l) => ({ ...l })))

/** Quelle: markierter Text, sonst das ganze Dokument. */
const sourceText = computed<string>(() =>
  props.selection.hasSelection ? (props.editor?.selectedText() ?? '') : store.activePlain,
)
const sourceLabel = computed(() =>
  props.selection.hasSelection
    ? t.value.ai.sourceSelection
    : sourceText.value.trim() === ''
      ? t.value.ai.sourceEmpty
      : t.value.ai.sourceDocument,
)
const tooLong = computed(() => sourceText.value.length > AI_MAX_CHARS)

/** Wohin die KI beim Direkt-Schreiben schreibt: Auswahl, ganzes Dokument oder Cursor. */
const liveTarget = computed<LiveInsertTarget>(() =>
  props.selection.hasSelection
    ? 'selection'
    : sourceText.value.trim() === ''
      ? 'cursor'
      : 'document',
)

const canStart = computed(() => {
  if (ai.running.value || tooLong.value) return false
  if (mode.value !== 'write') return sourceText.value.trim() !== ''
  return instruction.value.trim() !== '' || sourceText.value.trim() !== ''
})

const errorText = computed(() => {
  const err = ai.error.value
  if (!err) return ''
  if (err.code === 'network') return t.value.ai.errorNetwork
  return err.message || t.value.ai.errorGeneric
})

async function start(): Promise<void> {
  if (!canStart.value) return
  const request: AiRequest = {
    action: mode.value,
    text: sourceText.value,
    instruction:
      mode.value === 'write'
        ? instruction.value.trim()
        : mode.value === 'csv'
          ? csvColumns.value.trim()
          : undefined,
    targetLanguage: mode.value === 'translate' ? targetLanguage.value : undefined,
    locale: locale.value,
  }
  const live = liveMode.value ? (props.editor?.beginLiveInsert(liveTarget.value) ?? null) : null
  if (!live) {
    await ai.run(request)
    return
  }
  // Direkt-Modus: jeder Zwischenstand landet im Dokument; am Ende EINE Undo-Stufe.
  // Ein Abbruch durch den Nutzer behaelt den Teiltext (wie die Vorschau), ein
  // Fehler oder eine leere Antwort stellt den alten Inhalt wieder her.
  const target = liveTarget.value
  await ai.run(request, { onDelta: live.update })
  if (ai.error.value === null && ai.output.value !== '') {
    live.commit()
    showToast(target === 'document' ? t.value.ai.replaced : t.value.ai.inserted, { key: 'ai' })
  } else {
    live.abort()
  }
}

/* ---------- Ergebnis übernehmen ---------- */
/** An der Cursorposition einfügen bzw. die Auswahl ersetzen. */
function insertResult(): void {
  const editor = props.editor
  const text = ai.output.value
  if (!editor || !text) return
  if (text.includes('\n')) editor.insertHtml(plainToHtml(text))
  else editor.insertText(text)
  showToast(t.value.ai.inserted, { key: 'ai' })
}

/** Ganzes Dokument durch das Ergebnis ersetzen (eine Undo-Stufe). */
function replaceDocument(): void {
  const text = ai.output.value
  if (!text) return
  store.replaceContent(plainToHtml(text))
  showToast(t.value.ai.replaced, { key: 'ai' })
}

function openAsDocument(): void {
  const text = ai.output.value
  if (!text) return
  const base = store.activeTitle || t.value.doc.untitled
  const name =
    mode.value === 'translate' ? `${base} (${targetLanguage.value})` : t.value.ai.newDocName(base)
  store.openDocument(name, plainToHtml(text))
  showToast(t.value.ai.openedDoc, { key: 'ai' })
}

/** CSV-Ergebnis als Datei speichern (UTF-8 mit BOM und CRLF, damit Excel es direkt oeffnet). */
function saveCsv(): void {
  const text = ai.output.value.trim()
  if (!text) return
  const base = (store.activeTitle || t.value.doc.untitled).replace(/[\\/:*?"<>|]+/g, '-').trim()
  downloadBlob(
    `\ufeff${text.replace(/\r?\n/g, '\r\n')}\r\n`,
    `${base}.csv`,
    'text/csv;charset=utf-8',
  )
  showToast(t.value.ai.csvSaved, { key: 'ai' })
}

async function copyResult(): Promise<void> {
  try {
    await navigator.clipboard.writeText(ai.output.value)
    showToast(t.value.toast.copied, { key: 'copy' })
  } catch {
    showToast(t.value.toast.copyFailed, { type: 'error' })
  }
}

function focus(): void {
  if (mode.value === 'write') instructionInput.value?.focus()
  else if (mode.value === 'csv') columnsInput.value?.focus()
}

watch(mode, () => nextTick(focus))
onBeforeUnmount(() => ai.cancel())

defineExpose({ focus })
</script>

<template>
  <section
    class="kodini-find-panel kodini-ai-panel flex flex-col gap-2 border-b border-line bg-surface-2 px-4 py-3"
    :aria-label="t.ai.title"
  >
    <div class="flex flex-wrap items-center gap-2">
      <UiSegmentedControl v-model="mode" size="sm" :label="t.ai.title" :options="modeOptions" />
      <span class="text-xs text-ink-3">{{ sourceLabel }}</span>
      <label
        v-if="mode !== 'csv'"
        class="flex cursor-pointer items-center gap-1 text-xs text-ink-2"
        :title="t.ai.directTitle"
      >
        <input
          v-model="direct"
          type="checkbox"
          class="accent-accent"
          :disabled="ai.running.value"
        />
        {{ t.ai.direct }}
      </label>
      <span class="flex-1" />
      <UiIconButton size="sm" :label="t.ai.close" @click="emit('close')">
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <path
            d="M4 4l8 8M12 4l-8 8"
            fill="none"
            stroke="currentColor"
            stroke-width="1.6"
            stroke-linecap="round"
          />
        </svg>
      </UiIconButton>
    </div>

    <div class="flex flex-wrap items-end gap-2">
      <textarea
        v-if="mode === 'write'"
        ref="instructionInput"
        v-model="instruction"
        rows="2"
        class="fr-input ai-instruction min-w-40 flex-1"
        :placeholder="
          sourceText.trim() === '' ? t.ai.instructionPlaceholderEmpty : t.ai.instructionPlaceholder
        "
        :disabled="ai.running.value"
        @keydown.enter.ctrl.prevent="start"
        @keydown.enter.meta.prevent="start"
        @keydown.esc.prevent="emit('close')"
      />
      <label
        v-else-if="mode === 'csv'"
        class="flex min-w-40 flex-1 items-center gap-2 text-xs text-ink-2"
      >
        {{ t.ai.columns }}
        <input
          ref="columnsInput"
          v-model="csvColumns"
          type="text"
          class="fr-input h-8 flex-1"
          :placeholder="AI_CSV_COLUMNS"
          :disabled="ai.running.value"
          @keydown.enter.prevent="start"
          @keydown.esc.prevent="emit('close')"
        />
      </label>
      <UiSelect
        v-else
        v-model="targetLanguage"
        size="sm"
        inline
        :label="t.ai.targetLanguage"
        :options="languageOptions"
        :disabled="ai.running.value"
      />
      <UiButton
        v-if="!ai.running.value"
        size="sm"
        variant="primary"
        :disabled="!canStart"
        :title="t.ai.startTitle"
        @click="start"
      >
        {{
          mode === 'write' ? t.ai.startWrite : mode === 'csv' ? t.ai.startCsv : t.ai.startTranslate
        }}
      </UiButton>
      <UiButton v-else size="sm" variant="secondary" @click="ai.cancel()">
        {{ t.ai.cancel }}
      </UiButton>
    </div>

    <p v-if="tooLong" class="text-xs text-danger">{{ t.ai.tooLong(AI_MAX_CHARS) }}</p>
    <p v-else-if="errorText" class="text-xs text-danger" role="alert">{{ errorText }}</p>

    <template v-if="liveMode">
      <p v-if="ai.running.value" class="text-xs text-ink-3" aria-live="polite">
        {{ t.ai.writing }}<span class="ai-cursor" aria-hidden="true" />
      </p>
      <p v-else-if="ai.truncated.value" class="text-xs text-ink-3">{{ t.ai.truncated }}</p>
      <p v-else class="text-xs text-ink-3">{{ t.ai.privacyHint }}</p>
    </template>
    <template v-else-if="ai.output.value !== ''">
      <pre
        class="ai-output max-h-48 overflow-auto whitespace-pre-wrap rounded-sm border border-line bg-surface-1 p-2 text-sm text-ink"
        aria-live="polite">{{ ai.output.value }}<span v-if="ai.running.value" class="ai-cursor" aria-hidden="true" /></pre>
      <p v-if="ai.truncated.value" class="text-xs text-ink-3">{{ t.ai.truncated }}</p>
      <div v-if="ai.hasResult.value" class="flex flex-wrap items-center gap-2">
        <UiButton v-if="mode === 'csv'" size="sm" variant="primary" @click="saveCsv">
          {{ t.ai.saveCsv }}
        </UiButton>
        <UiButton
          v-else
          size="sm"
          variant="primary"
          :title="t.ai.insertTitle"
          @click="insertResult"
        >
          {{ selection.hasSelection ? t.ai.replaceSelection : t.ai.insert }}
        </UiButton>
        <UiButton
          v-if="mode !== 'csv'"
          size="sm"
          variant="secondary"
          :title="t.ai.replaceDocTitle"
          @click="replaceDocument"
        >
          {{ t.ai.replaceDoc }}
        </UiButton>
        <UiButton size="sm" variant="secondary" @click="openAsDocument">{{ t.ai.newDoc }}</UiButton>
        <UiButton size="sm" variant="ghost" @click="copyResult">{{ t.ai.copy }}</UiButton>
        <span class="flex-1" />
        <span class="text-xs text-ink-3">{{ t.ai.privacyHint }}</span>
      </div>
    </template>
    <p v-else class="text-xs text-ink-3">{{ t.ai.privacyHint }}</p>
  </section>
</template>

<style scoped>
.fr-input {
  @apply rounded-sm border border-line-strong bg-surface-1 px-2 text-sm text-ink outline-none focus:border-accent focus-visible:shadow-focus;
}
.ai-instruction {
  @apply resize-y py-1.5;
  line-height: var(--ds-leading);
  min-height: 2.5rem;
}
.ai-output {
  font-family: inherit;
  line-height: var(--ds-leading);
}
.ai-cursor {
  display: inline-block;
  width: 0.5em;
  height: 1em;
  margin-left: 1px;
  vertical-align: text-bottom;
  background: var(--ds-accent);
  animation: ai-blink 1s steps(2, start) infinite;
}
@media (prefers-reduced-motion: reduce) {
  .ai-cursor {
    animation: none;
  }
}
@keyframes ai-blink {
  to {
    visibility: hidden;
  }
}
</style>

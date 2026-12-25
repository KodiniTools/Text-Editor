<script setup lang="ts">
import '@/styles/kodini-controls.css'
import {
  computed,
  defineAsyncComponent,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  watch,
} from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useEditorStore } from '@/stores/editor'
import { useKeyboardShortcuts } from '@/composables/useKeyboardShortcuts'
import { useFileDrop } from '@/composables/useFileDrop'
import { useI18n } from '@/i18n'
import { pageSizeCss } from '@/utils/pageFormats'
import { printPageRule } from '@/utils/printLayout'
import { pageRenderOptions } from '@/utils/pageRenderOptions'
import { renderPdf } from '@/utils/exportPdf'
import { writeSaveTarget } from '@/utils/saveFile'
import { useSaveDialog } from '@/composables/useSaveDialog'
import { isBackupFile, isHtmlFile, isImageFile, isTextFile, readFileAsText } from '@/utils/files'
import { isPdfFile } from '@/utils/pdfText'
import { openInNewTab } from '@/utils/openInNewTab'
import { useOpenPdf } from '@/composables/useOpenPdf'
import { htmlFileToSource, textFileContent } from '@/utils/richText'
import {
  handoffContent,
  handoffDocumentName,
  isAiInstructionHandoff,
  readHandoff,
} from '@/utils/handoff'
import { loadFont, findFont } from '@/config/fonts'
import { useToast } from '@/composables/useToast'
import type { EditorApi, SelectionFormat } from '@/types'
import type { Transform } from '@/utils/textTransforms'
import { UiButton, UiIconButton, UiKbd } from '@/components/ui'

import DocumentTabs from '@/components/DocumentTabs.vue'
import PrintRoot from '@/components/PrintRoot.vue'
import EditorToolbar from '@/components/EditorToolbar.vue'
import FormatBar from '@/components/FormatBar.vue'
import EditorArea from '@/components/EditorArea.vue'
import FindReplace from '@/components/FindReplace.vue'
import StatusBar from '@/components/StatusBar.vue'
import ShortcutHelp from '@/components/ShortcutHelp.vue'
import SaveDialog from '@/components/SaveDialog.vue'
import MarkdownPreview from '@/components/MarkdownPreview.vue'
import { AI_ENABLED } from '@/config/ai'

// KI-Panel lazy: eigener Chunk, der ohne VITE_AI_ENABLED nie geladen wird.
const AiPanel = defineAsyncComponent(() => import('@/components/AiPanel.vue'))
import { LIMITS } from '@/stores/editor'

const store = useEditorStore()
const { t } = useI18n()
const { showToast } = useToast()
const { requestSave } = useSaveDialog()
const route = useRoute()
const router = useRouter()

const editorAreaRef = ref<InstanceType<typeof EditorArea> | null>(null)
const findRef = ref<InstanceType<typeof FindReplace> | null>(null)
const aiRef = ref<{ focus: () => void } | null>(null)
const toolbarRef = ref<InstanceType<typeof EditorToolbar> | null>(null)
const formatBarRef = ref<InstanceType<typeof FormatBar> | null>(null)

const editorApi = computed<EditorApi | null>(() => editorAreaRef.value)

const showFind = ref(false)
const showHelp = ref(false)
const showMarkdown = ref(false)
const showAi = ref(false)
/** Anweisung, mit der das KI-Panel beim naechsten Oeffnen vorbelegt wird (Uebernahme). */
const aiInitialInstruction = ref('')
const cursorLine = ref(1)
const cursorCol = ref(1)

/* ---------- Fokus-Zoom ---------- */
// Ob eine feste Seitengroesse aktiv ist (A4/A3/...). Dann skaliert das Blatt
// ueber store.pageZoom; ohne Seitenformat zoomt der Fließtext direkt.
const pageActive = computed(() => store.settings.pageFormat !== 'none')

// Zoomfaktor fuer den Fließtext im Fokus (nur ohne Seitenformat). Bewusst
// sitzungslokal, nicht in den Einstellungen -- der Zoom ist eine Lesehilfe fuer
// den Moment und soll den gespeicherten Editorzustand nicht veraendern.
const plainFocusZoom = ref(1)

// Gemeinsamer Zoomwert fuer die Fokus-Bedienleiste: im Seiten-Modus der
// persistente Seiten-Zoom, sonst der sitzungslokale Fließtext-Zoom.
const focusZoom = computed<number>(() =>
  pageActive.value ? store.settings.pageZoom : plainFocusZoom.value,
)

function setFocusZoom(value: number): void {
  const clamped = Math.min(
    LIMITS.zoom.max,
    Math.max(LIMITS.zoom.min, Math.round(value * 100) / 100),
  )
  if (pageActive.value) store.updateSettings({ pageZoom: clamped })
  else plainFocusZoom.value = clamped
}

function zoomIn(): void {
  setFocusZoom(focusZoom.value + LIMITS.zoom.step)
}
function zoomOut(): void {
  setFocusZoom(focusZoom.value - LIMITS.zoom.step)
}
function resetZoom(): void {
  setFocusZoom(1)
}

// An die Editorflaeche gereichter Zoom: nur im Fokus OHNE Seitenformat wirkt der
// Fließtext-Zoom (im Seiten-Modus macht das Blatt die Skalierung selbst).
const contentZoom = computed<number>(() =>
  store.settings.focusMode && !pageActive.value ? plainFocusZoom.value : 1,
)

// Scroll-Freiraum unten, solange die schwebende Zoom-Leiste sichtbar ist (nur im
// Fokus). So laesst sich die letzte Zeile ueber die Leiste scrollen und bleibt
// bearbeitbar, statt von ihr verdeckt zu werden. Wert = Hoehe der Leiste (~44 px)
// + Abstand nach unten (16 px) + etwas Luft.
const FOCUS_BAR_INSET = 84
const contentBottomInset = computed<number>(() => (store.settings.focusMode ? FOCUS_BAR_INSET : 0))

// Aktueller Formatzustand der Auswahl -- fuer die Fett/Kursiv-Knoepfe und die
// Entscheidung, ob Farbe auf die Auswahl oder das ganze Dokument wirkt.
const selFormat = ref<SelectionFormat>({
  hasSelection: false,
  allSelected: false,
  bold: false,
  italic: false,
  underline: false,
  strikethrough: false,
  highlight: false,
  link: false,
  linkHref: '',
  color: '',
  block: 'p',
  quote: false,
  bulletList: false,
  numberedList: false,
})
function onSelFormat(state: SelectionFormat): void {
  selFormat.value = state
}

function onTransform(fn: Transform): void {
  editorApi.value?.applyTransform(fn)
}

function onCursor(line: number, col: number): void {
  cursorLine.value = line
  cursorCol.value = col
}

function openFind(): void {
  showFind.value = true
  nextTick(() => findRef.value?.focus())
}

function toggleFind(): void {
  if (showFind.value) {
    showFind.value = false
    editorApi.value?.focusEditor()
  } else {
    openFind()
  }
}

/** KI-Panel (Schreiben/Uebersetzen) ein-/ausblenden -- nur wenn konfiguriert. */
function toggleAi(): void {
  if (!AI_ENABLED) return
  if (showAi.value) {
    showAi.value = false
    aiInitialInstruction.value = ''
    editorApi.value?.focusEditor()
  } else {
    showAi.value = true
    nextTick(() => aiRef.value?.focus())
  }
}

/* ---------- Shortcut-Helfer (Turbo-Nutzer) ---------- */
/** Weiter-/Rueckwaerts-Suchen per Tastatur: Suche oeffnen, sonst direkt springen. */
function findNextShortcut(): void {
  if (showFind.value) findRef.value?.next()
  else openFind()
}
function findPrevShortcut(): void {
  if (showFind.value) findRef.value?.prev()
  else openFind()
}

/** Zu Dokument n springen (1..8 = Position, 9 = letztes). */
function switchToDocument(n: number): void {
  const docs = store.documents
  const idx = n >= 9 ? docs.length - 1 : n - 1
  const doc = docs[idx]
  if (doc) store.switchDocument(doc.id)
}

/** Schriftgroesse per Tastatur aendern (Store begrenzt auf den gueltigen Bereich). */
function nudgeFontSize(delta: number): void {
  store.updateSettings({ fontSize: store.settings.fontSize + delta * LIMITS.fontSize.step })
}

function toggleFocus(): void {
  store.updateSettings({ focusMode: !store.settings.focusMode })
}

function toggleHelp(): void {
  showHelp.value = !showHelp.value
}

/* ---------- Drag & Drop (Datei ins Fenster ziehen) ---------- */
/**
 * Verteilt abgelegte Dateien: Bilder ins Dokument, `.json`-Sicherungen
 * wiederherstellen, Text (.txt/.md/...) als neues Dokument oeffnen.
 */
const { openPdf } = useOpenPdf()
async function handleDroppedFiles(files: File[]): Promise<void> {
  for (const file of files) {
    if (AI_ENABLED && isPdfFile(file)) {
      // PDF (nur KI-Version): Text auslesen und als Dokument oeffnen.
      await openPdf(file)
    } else if (isImageFile(file)) {
      const ok = await editorApi.value?.insertImageFile(file)
      if (ok) showToast(t.value.toolbar.imageToast, { key: 'image' })
      else showToast(t.value.toast.imageFailed, { type: 'error' })
    } else if (isBackupFile(file)) {
      try {
        const n = store.importBackup(JSON.parse(await readFileAsText(file)))
        if (n > 0) showToast(t.value.toast.backupRestored(n), { key: 'backup' })
        else showToast(t.value.toast.backupInvalid, { type: 'error' })
      } catch {
        showToast(t.value.toast.backupInvalid, { type: 'error' })
      }
    } else if (isHtmlFile(file)) {
      // HTML als QUELLTEXT oeffnen -- das Markup bleibt sichtbar/editierbar.
      const name = file.name.replace(/\.[^.]+$/, '')
      store.openDocument(name, htmlFileToSource(await readFileAsText(file)))
      showToast(t.value.toast.opened(name), { key: 'open' })
    } else if (isTextFile(file)) {
      const name = file.name.replace(/\.[^.]+$/, '')
      store.openDocument(name, textFileContent(await readFileAsText(file)))
      showToast(t.value.toast.opened(name), { key: 'open' })
    }
  }
}

const { active: dropActive } = useFileDrop(handleDroppedFiles)

/* ---------- Uebernahme aus anderen KodiniTools ---------- */
/**
 * Ein sendendes Tool (z. B. der Playlist Generator) legt eine Datei im
 * localStorage ab und oeffnet den Editor mit `?source=<tool>`. Der Eintrag wird
 * bei JEDEM Editor-Start gelesen, nicht nur mit `?source`: Erreicht die Datei den
 * Editor erst beim naechsten Oeffnen (Popup blockiert, Tab geschlossen, alte
 * Version aus dem Service-Worker-Cache), geht sie so nicht verloren -- sie
 * verfaellt nach einer Stunde (siehe utils/handoff.ts). `?source` steuert nur
 * den Hinweis, wenn nichts (Gueltiges) vorliegt, und wird danach entfernt.
 */
function consumeHandoff(): void {
  const expected = typeof route.query.source === 'string'
  const doc = readHandoff()
  if (doc && isAiInstructionHandoff(doc) && AI_ENABLED) {
    // Prompt aus dem Prompt-Studio: nicht als Dokument, sondern als KI-Anweisung.
    aiInitialInstruction.value = doc.content
    showAi.value = true
    nextTick(() => aiRef.value?.focus())
    showToast(t.value.toast.handoffPrompt(doc.name), { key: 'handoff' })
  } else if (doc) {
    // Ohne KI-Funktionen landet auch ein Prompt als normales Dokument im Editor.
    store.openDocument(handoffDocumentName(doc), handoffContent(doc))
    showToast(t.value.toast.handoffOpened(doc.name), { key: 'handoff' })
  } else if (expected) {
    showToast(t.value.toast.handoffEmpty, { type: 'info' })
  }
  if (expected) {
    const query = { ...route.query }
    delete query.source
    void router.replace({ query })
  }
}

/* ---------- Vorschau in neuem Tab ---------- */
/**
 * Oeffnet die exakte Vorschau in einem eigenen Tab. Vorher den aktuellen Stand
 * in den localStorage schreiben, damit der neue Tab (eigene App-Instanz) ihn
 * beim Start liest.
 */
function openPreview(): void {
  store.persistNow()
  // Marker im Hash: die Vorschau erkennt daran, dass sie vom Editor geoeffnet
  // wurde, und schliesst sich beim "Zum Editor" (statt einen frischen Editor
  // ohne Undo-Historie zu laden).
  if (openInNewTab(`${import.meta.env.BASE_URL}preview#from=editor`)) {
    showToast(t.value.toast.previewOpened, { key: 'preview' })
  } else {
    showToast(t.value.toast.previewBlocked, { type: 'error' })
  }
}

/* ---------- Drucken / Als PDF ---------- */

/**
 * Haelt die `@page`-Regel (Papiergroesse + Ausrichtung) im Kopf des Dokuments
 * aktuell, damit sowohl "Als PDF" als auch Strg+P im gewaehlten Format drucken.
 * Ohne gewaehltes Format faellt pageSizeCss auf A4 Hochformat zurueck.
 */
let pageStyleEl: HTMLStyleElement | null = null
function syncPageStyle(): void {
  if (typeof document === 'undefined') return
  if (!pageStyleEl) {
    pageStyleEl = document.createElement('style')
    pageStyleEl.id = 'kodini-page-size'
    document.head.appendChild(pageStyleEl)
  }
  const size = pageSizeCss(store.settings.pageFormat, store.settings.pageOrientation)
  pageStyleEl.textContent = printPageRule(size)
}

function printDocument(): void {
  syncPageStyle()
  // Warten, bis der Druckinhalt im DOM steht, dann den Druckdialog oeffnen.
  nextTick(() => {
    showToast(t.value.toast.printing, { type: 'info', key: 'print' })
    window.print()
  })
}

/* ---------- Ein-Klick-PDF ---------- */
const exporting = ref(false)
async function exportPdfDocument(): Promise<void> {
  if (exporting.value) return
  // Ziel ZUERST abfragen: der System-Dialog braucht die Nutzergeste, die nach
  // dem (langen) Rastern verfallen waere.
  const target = await requestSave({
    base: store.activeTitle || 'dokument',
    ext: 'pdf',
    type: 'application/pdf',
  })
  if (!target) return
  exporting.value = true
  try {
    // Schrift vor dem Rastern sicher laden, sonst faellt der Export auf eine
    // Ersatzschrift zurueck.
    await loadFont(findFont(store.settings.fontFamily))
    const { blob } = await renderPdf({
      ...pageRenderOptions(store.settings, store.activeContent, store.activeImages),
      fileName: target.fileName,
    })
    await writeSaveTarget(target, blob, 'application/pdf')
    showToast(t.value.toast.pdfDone, { key: 'pdf' })
  } catch {
    showToast(t.value.toast.pdfFailed, { type: 'error' })
  } finally {
    exporting.value = false
  }
}

onMounted(() => {
  syncPageStyle()
  consumeHandoff()
})
onBeforeUnmount(() => pageStyleEl?.remove())
watch(() => [store.settings.pageFormat, store.settings.pageOrientation], syncPageStyle)

useKeyboardShortcuts({
  // Datei & Dokumente
  'mod+m': () => store.newDocument(),
  'mod+o': () => toolbarRef.value?.triggerImport(),
  'mod+s': () => toolbarRef.value?.download('txt'),
  'mod+shift+s': exportPdfDocument,
  'mod+p': printDocument,
  'alt+1': () => switchToDocument(1),
  'alt+2': () => switchToDocument(2),
  'alt+3': () => switchToDocument(3),
  'alt+4': () => switchToDocument(4),
  'alt+5': () => switchToDocument(5),
  'alt+6': () => switchToDocument(6),
  'alt+7': () => switchToDocument(7),
  'alt+8': () => switchToDocument(8),
  'alt+9': () => switchToDocument(9),

  // Bearbeiten & Suchen
  'mod+z': () => store.undo(),
  'mod+y': () => store.redo(),
  'mod+shift+z': () => store.redo(),
  'mod+f': openFind,
  'mod+g': findNextShortcut,
  'mod+shift+g': findPrevShortcut,
  'mod+shift+k': toggleAi,

  // Format
  'mod+b': () => editorApi.value?.toggleBold(),
  'mod+i': () => editorApi.value?.toggleItalic(),
  'mod+u': () => editorApi.value?.toggleUnderline(),
  'mod+shift+x': () => editorApi.value?.toggleStrikethrough(),
  'mod+shift+h': () => editorApi.value?.toggleHighlight(),
  'mod+k': () => formatBarRef.value?.openLinkEditor(),
  'mod+\\': () => editorApi.value?.clearFormatting(),
  'mod+shift+.': () => nudgeFontSize(1),
  'mod+shift+,': () => nudgeFontSize(-1),

  // Absaetze & Listen
  'mod+alt+0': () => editorApi.value?.setBlock('p'),
  'mod+alt+1': () => editorApi.value?.setBlock('h1'),
  'mod+alt+2': () => editorApi.value?.setBlock('h2'),
  'mod+alt+3': () => editorApi.value?.setBlock('h3'),
  'mod+shift+9': () => editorApi.value?.toggleQuote(),
  'mod+shift+8': () => editorApi.value?.toggleBulletList(),
  'mod+shift+7': () => editorApi.value?.toggleNumberedList(),

  // Ansicht
  'mod+shift+f': toggleFocus,
  'mod+/': toggleHelp,
  f1: toggleHelp,
  esc: () => {
    if (showHelp.value) {
      showHelp.value = false
    } else if (showFind.value) {
      showFind.value = false
      editorApi.value?.focusEditor()
    } else if (showAi.value) {
      toggleAi()
    } else if (store.settings.focusMode) {
      // Fokus-Modus mit Esc verlassen -- der Editor-Zustand bleibt vollstaendig
      // erhalten (Dokumente, Einstellungen, Undo/Redo-Historie).
      store.updateSettings({ focusMode: false })
    }
  },
})
</script>

<template>
  <div class="kodini-editor-shell relative flex h-full flex-col bg-surface-0 text-ink">
    <!-- Nur fuer Suchmaschinen/Screenreader: eine eindeutige Ueberschrift und
         Kurzbeschreibung der Seite (visuell ausgeblendet). -->
    <h1 class="sr-only">{{ t.seo.heading }}</h1>
    <p class="sr-only">{{ t.seo.tagline }}</p>

    <template v-if="!store.settings.focusMode">
      <DocumentTabs />
      <EditorToolbar
        ref="toolbarRef"
        :editor="editorApi"
        :selection="selFormat"
        :markdown-open="showMarkdown"
        :ai-open="showAi"
        @transform="onTransform"
        @toggle-find="toggleFind"
        @toggle-ai="toggleAi"
        @print="printDocument"
        @export-pdf="exportPdfDocument"
        @preview="openPreview"
        @toggle-markdown="showMarkdown = !showMarkdown"
        @help="showHelp = true"
      />
      <FormatBar ref="formatBarRef" :editor="editorApi" :selection="selFormat" />
    </template>

    <FindReplace v-if="showFind" ref="findRef" :editor="editorApi" @close="toggleFind" />
    <AiPanel
      v-if="AI_ENABLED && showAi"
      ref="aiRef"
      :editor="editorApi"
      :selection="selFormat"
      :initial-instruction="aiInitialInstruction"
      @close="toggleAi"
    />

    <ShortcutHelp v-if="showHelp" @close="showHelp = false" />
    <SaveDialog />

    <div class="flex min-h-0 flex-1 flex-col md:flex-row">
      <div class="min-h-0 min-w-0 flex-1">
        <EditorArea
          ref="editorAreaRef"
          class="h-full"
          :content-zoom="contentZoom"
          :bottom-inset="contentBottomInset"
          @cursor="onCursor"
          @selchange="onSelFormat"
        />
      </div>
      <!-- Markdown-Live-Vorschau: auf schmalen Schirmen unter dem Editor,
           ab md nebeneinander (je halbe Breite). -->
      <MarkdownPreview
        v-if="showMarkdown"
        class="min-h-0 min-w-0 flex-1 border-t border-line md:border-l md:border-t-0"
        @close="showMarkdown = false"
      />
    </div>

    <StatusBar v-if="!store.settings.focusMode" :cursor-line="cursorLine" :cursor-col="cursorCol" />

    <!--
      Ablage-Ueberlagerung fuer Drag & Drop. pointer-events-none, damit sie die
      Drop-Erkennung (auf window) nicht stoert -- rein visuell.
    -->
    <div
      v-if="dropActive"
      class="kodini-drop-overlay pointer-events-none absolute inset-0 z-50 flex items-center justify-center bg-accent-soft p-6"
    >
      <div
        class="kodini-drop-panel rounded-lg border-2 border-dashed border-accent bg-surface-1 px-8 py-6 text-center shadow-overlay"
      >
        <svg viewBox="0 0 24 24" class="mx-auto mb-2 h-9 w-9 text-accent" aria-hidden="true">
          <path
            d="M12 16V4m0 0L7 9m5-5l5 5M5 17v2a1 1 0 001 1h12a1 1 0 001-1v-2"
            fill="none"
            stroke="currentColor"
            stroke-width="1.7"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </svg>
        <p class="text-lg font-semibold text-ink">{{ t.drop.title }}</p>
        <p class="mt-1 text-sm text-ink-3">{{ AI_ENABLED ? t.drop.hintPdf : t.drop.hint }}</p>
      </div>
    </div>

    <!--
      Fokus verlassen: bewusst ABSOLUTE innerhalb des Editorbereichs (nicht fixed
      zum Viewport), damit der Knopf UNTER der globalen, klebrigen Navigation
      sitzt und nicht von ihr verdeckt wird. Zusaetzlich beendet Esc den Fokus.
    -->
    <button
      v-if="store.settings.focusMode"
      type="button"
      class="absolute right-4 top-4 z-40 inline-flex items-center gap-2 rounded-full border border-line bg-surface-1 px-4 py-2 text-sm font-medium text-ink shadow-overlay transition-colors hover:bg-surface-2"
      :title="`${t.focusOverlay.exit} (Esc)`"
      @click="store.updateSettings({ focusMode: false })"
    >
      <svg viewBox="0 0 16 16" class="h-4 w-4" aria-hidden="true">
        <path
          d="M4 4l8 8M12 4l-8 8"
          fill="none"
          stroke="currentColor"
          stroke-width="1.6"
          stroke-linecap="round"
        />
      </svg>
      {{ t.focusOverlay.exit }}
      <UiKbd :keys="['Esc']" />
    </button>

    <!--
      Zoom-Bedienleiste im Fokus: unten mittig schwebend. Verkleinern / aktueller
      Prozentwert / Vergroessern und ein eigener "Zuruecksetzen"-Knopf. Der Zoom
      vergroessert nur die Darstellung (CSS zoom bzw. Seiten-Zoom) -- der Text
      bleibt dabei vollstaendig bearbeitbar.
    -->
    <div
      v-if="store.settings.focusMode"
      class="absolute bottom-4 left-1/2 z-40 flex -translate-x-1/2 items-center gap-1 rounded-full border border-line bg-surface-1 px-2 py-1.5 text-ink shadow-overlay"
    >
      <UiIconButton
        size="sm"
        round
        :label="t.focusOverlay.zoomOut"
        :disabled="focusZoom <= LIMITS.zoom.min + 0.001"
        @click="zoomOut"
      >
        <svg viewBox="0 0 16 16" class="h-4 w-4" aria-hidden="true">
          <path
            d="M3 8h10"
            fill="none"
            stroke="currentColor"
            stroke-width="1.6"
            stroke-linecap="round"
          />
        </svg>
      </UiIconButton>
      <span
        class="min-w-[3.25rem] select-none text-center text-sm font-medium tabular-nums"
        :aria-label="t.focusOverlay.zoomLabel"
        >{{ Math.round(focusZoom * 100) }} %</span
      >
      <UiIconButton
        size="sm"
        round
        :label="t.focusOverlay.zoomIn"
        :disabled="focusZoom >= LIMITS.zoom.max - 0.001"
        @click="zoomIn"
      >
        <svg viewBox="0 0 16 16" class="h-4 w-4" aria-hidden="true">
          <path
            d="M8 3v10M3 8h10"
            fill="none"
            stroke="currentColor"
            stroke-width="1.6"
            stroke-linecap="round"
          />
        </svg>
      </UiIconButton>
      <span class="mx-0.5 h-5 w-px bg-line" aria-hidden="true" />
      <UiButton
        size="sm"
        variant="ghost"
        :title="t.focusOverlay.zoomReset"
        :disabled="Math.abs(focusZoom - 1) < 0.001"
        @click="resetZoom"
      >
        <template #icon>
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path
              d="M3.5 8a4.5 4.5 0 106-4.24M3.5 3.5v2.2h2.2"
              fill="none"
              stroke="currentColor"
              stroke-width="1.6"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          </svg>
        </template>
        {{ t.focusOverlay.zoomReset }}
      </UiButton>
    </div>

    <!-- Druckausgabe: am Bildschirm ausgeblendet, beim Drucken das einzig Sichtbare. -->
    <PrintRoot />
  </div>
</template>

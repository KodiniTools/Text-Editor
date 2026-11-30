<script setup lang="ts">
import { computed, ref } from 'vue'
import { useEditorStore } from '@/stores/editor'
import TransformMenu from './TransformMenu.vue'
import type { Transform } from '@/utils/textTransforms'
import type { EditorApi, SelectionFormat } from '@/types'
import { useI18n } from '@/i18n'
import { usePageFormatLabel } from '@/composables/usePageFormatLabel'
import { useToast } from '@/composables/useToast'
import { useAnchoredMenu } from '@/composables/useAnchoredMenu'
import { useShareDocument, type ShareFormat } from '@/composables/useShareDocument'
import { pageRenderOptions } from '@/utils/pageRenderOptions'
import { buildHtmlDocument } from '@/utils/exportHtml'
import { htmlToMarkdown } from '@/utils/htmlToMarkdown'
import { isHtmlFile, readFileAsText } from '@/utils/files'
import { isPdfFile } from '@/utils/pdfText'
import { useOpenPdf } from '@/composables/useOpenPdf'
import { useSaveDialog } from '@/composables/useSaveDialog'
import { writeSaveTarget, type SaveExt } from '@/utils/saveFile'
import { htmlFileToSource, textFileContent } from '@/utils/richText'
import { AI_ENABLED } from '@/config/ai'

const store = useEditorStore()
const { t } = useI18n()
const { showToast } = useToast()
const pageFormatLabel = usePageFormatLabel()

// Editor-API + Auswahlzustand: fuer "Alles markieren/Auswahl aufheben".
// markdownOpen: hebt den Markdown-Knopf hervor, wenn die Vorschau offen ist.
const props = defineProps<{
  editor: EditorApi | null
  selection: SelectionFormat
  markdownOpen?: boolean
  aiOpen?: boolean
}>()

function newDocument(): void {
  store.newDocument()
  showToast(t.value.toast.newDoc, { key: 'newDoc' })
}

function clearText(): void {
  store.clearActiveDocument()
  showToast(t.value.toast.cleared, { type: 'info', key: 'clear' })
}

const emit = defineEmits<{
  transform: [fn: Transform]
  toggleFind: []
  print: []
  exportPdf: []
  preview: []
  toggleMarkdown: []
  toggleAi: []
  help: []
}>()

/** Leeres Dokument -> "Text loeschen" deaktivieren. */
const isEmpty = computed(() => store.activePlain.trim() === '')

/** Umschalten: alles markieren bzw. Markierung aufheben. */
function toggleSelectAll(): void {
  if (props.selection.allSelected) props.editor?.deselect()
  else props.editor?.selectAll()
}

const fileInput = ref<HTMLInputElement | null>(null)
const imageInput = ref<HTMLInputElement | null>(null)
const backupInput = ref<HTMLInputElement | null>(null)

// Speichern-Menue: haengt an seinem Knopf und liegt per Teleport im
// #modal-portal, damit es in der (auf Mobile horizontal scrollenden)
// Werkzeugleiste nicht abgeschnitten wird und ueber der Navigation liegt.
const {
  open: downloadOpen,
  anchorEl: downloadAnchor,
  menuEl: downloadMenu,
  style: downloadStyle,
  toggle: toggleDownload,
  close: closeDownload,
} = useAnchoredMenu(192)

/* ---------- Teilen ---------- */
// Eigenes Menue mit denselben Formaten wie "Speichern"; die Datei geht an den
// System-Dialog (Web Share API) statt in den Download-Ordner.
const {
  open: shareOpen,
  anchorEl: shareAnchor,
  menuEl: shareMenu,
  style: shareStyle,
  toggle: toggleShare,
  close: closeShare,
} = useAnchoredMenu(192)
const { share, sharing } = useShareDocument()
const { requestSave } = useSaveDialog()

/**
 * Gemeinsamer Speicherpfad aller Exporte: Menue schliessen, "Speichern unter"
 * (Dateiname, ggf. Speicherort) abfragen, dann Inhalt erzeugen und schreiben.
 * Der Inhalt entsteht erst NACH dem Dialog, damit er den aktuellen Stand hat.
 * Rueckgabe: false bei Abbruch oder Fehler (Hinweis ist dann schon gezeigt).
 */
async function saveAs(
  base: string,
  ext: SaveExt,
  type: string,
  content: () => BlobPart,
): Promise<boolean> {
  closeDownload()
  const target = await requestSave({ base, ext, type })
  if (!target) return false
  try {
    await writeSaveTarget(target, content(), type)
    return true
  } catch {
    showToast(t.value.toast.saveFailed, { type: 'error' })
    return false
  }
}

function shareAs(format: ShareFormat): void {
  closeShare()
  void share(format)
}

/* ---------- Bild einfuegen ---------- */
function triggerImage(): void {
  imageInput.value?.click()
}
async function onImageChosen(e: Event): Promise<void> {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file || !props.editor) return
  const ok = await props.editor.insertImageFile(file)
  if (ok) showToast(t.value.toolbar.imageToast, { key: 'image' })
  else showToast(t.value.toast.imageFailed, { type: 'error' })
}

/* ---------- Import ---------- */
function triggerImport(): void {
  fileInput.value?.click()
}
const { openPdf } = useOpenPdf()
/** Oeffnen-Dialog: PDF nur in der KI-Version (Text wird im Browser ausgelesen). */
const importAccept = AI_ENABLED
  ? '.txt,.md,.markdown,.html,.htm,.pdf,text/*,application/pdf'
  : '.txt,.md,.markdown,.html,.htm,text/*'
function onFileChosen(e: Event): void {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  if (AI_ENABLED && isPdfFile(file)) {
    input.value = ''
    void openPdf(file)
    return
  }
  const html = isHtmlFile(file)
  const reader = new FileReader()
  reader.onload = () => {
    const name = file.name.replace(/\.[^.]+$/, '')
    const raw = String(reader.result ?? '')
    // HTML als QUELLTEXT oeffnen: das Markup bleibt als Text sichtbar und
    // editierbar (kein Rendern). Text-/Markdown-Dateien ebenso, wenn sie Tags
    // enthalten (sonst wuerden z. B. `<br>` oder `<b>` gerendert und verschwinden).
    store.openDocument(name, html ? htmlFileToSource(raw) : textFileContent(raw))
    showToast(t.value.toast.opened(name), { key: 'open' })
  }
  reader.readAsText(file)
  input.value = ''
}

/* ---------- Export ---------- */
async function download(ext: 'txt' | 'md'): Promise<void> {
  const doc = store.activeDoc
  if (!doc) return
  // .md: echtes Markdown (Ueberschriften/Fett/Kursiv/Listen bleiben erhalten).
  // .txt: reiner Text.
  const type = ext === 'md' ? 'text/markdown;charset=utf-8' : 'text/plain;charset=utf-8'
  const ok = await saveAs(store.activeTitle || t.value.doc.untitled, ext, type, () =>
    ext === 'md' ? htmlToMarkdown(store.activeHtml) : store.activePlain,
  )
  if (ok) showToast(ext === 'md' ? t.value.toast.savedMd : t.value.toast.savedTxt, { key: 'save' })
}

/**
 * HTML-Export: eigenstaendiges Dokument mit derselben Typografie wie
 * Vorschau/PDF -- aber echter, auswaehlbarer Text (kein Rasterbild).
 */
async function exportHtml(): Promise<void> {
  const ok = await saveAs(store.activeTitle || 'dokument', 'html', 'text/html;charset=utf-8', () =>
    buildHtmlDocument({
      ...pageRenderOptions(store.settings, store.activeContent, store.activeImages),
      title: store.activeTitle || t.value.doc.untitled,
      lang: document.documentElement.lang || 'de',
    }),
  )
  if (ok) showToast(t.value.toast.savedHtml, { key: 'save' })
}

/**
 * HTML-Quelltext: speichert den Editor-Inhalt UNVERAENDERT als .html -- also den
 * Text 1:1, ohne den WYSIWYG-Wrapper (kein <head>, kein Kodini-CSS). Gedacht fuer
 * HTML-Fragmente/Partials, die als Quelltext geoeffnet und bearbeitet wurden.
 */
async function exportHtmlSource(): Promise<void> {
  const doc = store.activeDoc
  if (!doc) return
  const ok = await saveAs(
    store.activeTitle || 'dokument',
    'html',
    'text/html;charset=utf-8',
    () => store.activePlain,
  )
  if (ok) showToast(t.value.toast.savedHtmlSource, { key: 'save' })
}

function exportPdf(): void {
  closeDownload()
  emit('exportPdf')
}

/* ---------- Sicherung (Backup / Restore) ---------- */
async function exportBackup(): Promise<void> {
  const date = new Date().toISOString().slice(0, 10)
  let count = 0
  const ok = await saveAs(`kodini-texteditor-sicherung-${date}`, 'json', 'application/json', () => {
    const data = store.exportBackup()
    count = data.documents.length
    return JSON.stringify(data, null, 2)
  })
  if (ok) showToast(t.value.toast.backupSaved(count), { key: 'backup' })
}

function triggerRestore(): void {
  closeDownload()
  backupInput.value?.click()
}

async function onBackupChosen(e: Event): Promise<void> {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  try {
    const n = store.importBackup(JSON.parse(await readFileAsText(file)))
    if (n > 0) showToast(t.value.toast.backupRestored(n), { key: 'backup' })
    else showToast(t.value.toast.backupInvalid, { type: 'error' })
  } catch {
    showToast(t.value.toast.backupInvalid, { type: 'error' })
  }
}

async function copyAll(): Promise<void> {
  try {
    await navigator.clipboard.writeText(store.activePlain)
    showToast(t.value.toast.copied, { key: 'copy' })
  } catch {
    showToast(t.value.toast.copyFailed, { type: 'error' })
  }
}

/**
 * Fuegt den Inhalt der Zwischenablage an der Cursorposition ein: ein Bild als
 * frei platzierbares Bild, formatierten Text (HTML) mit Auszeichnung, sonst
 * reinen Text. Ein bewusster Knopf ist vor allem auf Touch-Geraeten hilfreich,
 * wo Strg+V fehlt. Die Zwischenablage-API ist erlaubnispflichtig und nur im
 * sicheren Kontext (https) verfuegbar -- schlaegt sie fehl, kommt ein Hinweis.
 */
async function pasteFromClipboard(): Promise<void> {
  const editor = props.editor
  if (!editor) return
  editor.focusEditor()
  // 1) Reichhaltige Zwischenablage (Bild/HTML) -- getType greift auf die echten
  //    Datenformate zu.
  try {
    if (navigator.clipboard?.read) {
      const items = await navigator.clipboard.read()
      for (const item of items) {
        const imageType = item.types.find((ty) => ty.startsWith('image/'))
        if (imageType) {
          const blob = await item.getType(imageType)
          const ext = imageType.split('/')[1] || 'png'
          const file = new File([blob], `bild.${ext}`, { type: imageType })
          const ok = await editor.insertImageFile(file)
          showToast(ok ? t.value.toolbar.imageToast : t.value.toast.imageFailed, {
            type: ok ? 'success' : 'error',
            key: 'paste',
          })
          return
        }
      }
      for (const item of items) {
        if (item.types.includes('text/html')) {
          const html = await (await item.getType('text/html')).text()
          if (html.trim()) {
            editor.insertHtml(html)
            showToast(t.value.toast.pasted, { key: 'paste' })
            return
          }
        }
      }
    }
  } catch {
    /* read() nicht erlaubt/unterstuetzt -> Text-Fallback unten */
  }
  // 2) Reiner Text (breit unterstuetzt, auch wo read() fehlt).
  try {
    const text = await navigator.clipboard.readText()
    if (text) {
      editor.insertText(text)
      showToast(t.value.toast.pasted, { key: 'paste' })
    } else {
      // Kein Text und kein lesbares Bild. Haeufigster Fall: eine im Datei-
      // Explorer kopierte Bilddatei -- die sieht der Knopf (asynchrone
      // Zwischenablage-API) NICHT. Der Nutzer bekommt den Weg gezeigt, der
      // funktioniert: Strg+V direkt im Text oder die Datei hineinziehen.
      showToast(t.value.toast.pasteImageHint, { type: 'info', key: 'paste' })
    }
  } catch {
    showToast(t.value.toast.pasteFailed, { type: 'error', key: 'paste' })
  }
}

defineExpose({ download, copyAll, triggerImport })
</script>

<template>
  <div
    class="kodini-toolbar hbar-scroll flex flex-wrap items-center gap-1 border-b border-line bg-surface-1 px-2 py-1.5"
  >
    <button type="button" class="tb-btn" :title="t.toolbar.newTitle" @click="newDocument">
      {{ t.toolbar.new }}
    </button>
    <button type="button" class="tb-btn" :title="t.toolbar.openTitle" @click="triggerImport">
      {{ t.toolbar.open }}
    </button>
    <button type="button" class="tb-btn" :title="t.toolbar.imageTitle" @click="triggerImage">
      {{ t.toolbar.image }}
    </button>

    <button
      ref="downloadAnchor"
      type="button"
      class="tb-btn"
      :title="t.toolbar.saveTitle"
      :aria-expanded="downloadOpen"
      @click="toggleDownload"
    >
      {{ t.toolbar.save }} ▾
    </button>
    <Teleport to="#modal-portal">
      <div
        v-if="downloadOpen"
        ref="downloadMenu"
        class="kodini-tool-menu fixed z-dialog w-48 overflow-y-auto rounded-md border border-line bg-surface-1 p-1 shadow-overlay"
        :style="downloadStyle"
      >
        <button type="button" class="menu-item" @click="download('txt')">
          {{ t.toolbar.asTxt }}
        </button>
        <button type="button" class="menu-item" @click="download('md')">
          {{ t.toolbar.asMd }}
        </button>
        <button type="button" class="menu-item leading-tight" @click="exportHtml">
          {{ t.toolbar.asHtml }}
          <span class="block text-xs text-ink-3">{{ t.toolbar.asHtmlHint }}</span>
        </button>
        <button type="button" class="menu-item leading-tight" @click="exportHtmlSource">
          {{ t.toolbar.asHtmlSource }}
          <span class="block text-xs text-ink-3">{{ t.toolbar.asHtmlSourceHint }}</span>
        </button>
        <button type="button" class="menu-item leading-tight" @click="exportPdf">
          {{ t.toolbar.asPdf }}
          <span class="block text-xs text-ink-3">{{ pageFormatLabel }}</span>
        </button>

        <div class="my-1 h-px bg-line" />

        <button type="button" class="menu-item leading-tight" @click="exportBackup">
          {{ t.toolbar.backupSave }}
          <span class="block text-xs text-ink-3">{{ t.toolbar.backupSaveHint }}</span>
        </button>
        <button type="button" class="menu-item leading-tight" @click="triggerRestore">
          {{ t.toolbar.backupRestore }}
          <span class="block text-xs text-ink-3">{{ t.toolbar.backupRestoreHint }}</span>
        </button>
      </div>
    </Teleport>

    <button
      ref="shareAnchor"
      type="button"
      class="tb-btn"
      :title="t.toolbar.shareTitle"
      :aria-expanded="shareOpen"
      :disabled="sharing || isEmpty"
      @click="toggleShare"
    >
      {{ t.toolbar.share }} ▾
    </button>
    <Teleport to="#modal-portal">
      <div
        v-if="shareOpen"
        ref="shareMenu"
        class="kodini-tool-menu fixed z-dialog w-48 overflow-y-auto rounded-md border border-line bg-surface-1 p-1 shadow-overlay"
        :style="shareStyle"
      >
        <button type="button" class="menu-item" @click="shareAs('txt')">
          {{ t.toolbar.asTxt }}
        </button>
        <button type="button" class="menu-item" @click="shareAs('md')">
          {{ t.toolbar.asMd }}
        </button>
        <button type="button" class="menu-item leading-tight" @click="shareAs('html')">
          {{ t.toolbar.asHtml }}
          <span class="block text-xs text-ink-3">{{ t.toolbar.asHtmlHint }}</span>
        </button>
        <button type="button" class="menu-item leading-tight" @click="shareAs('html-source')">
          {{ t.toolbar.asHtmlSource }}
          <span class="block text-xs text-ink-3">{{ t.toolbar.asHtmlSourceHint }}</span>
        </button>
        <button type="button" class="menu-item leading-tight" @click="shareAs('pdf')">
          {{ t.toolbar.asPdf }}
          <span class="block text-xs text-ink-3">{{ pageFormatLabel }}</span>
        </button>
        <p class="mt-1 border-t border-line px-2 pt-1.5 text-xs text-ink-3">
          {{ t.toolbar.shareHint }}
        </p>
      </div>
    </Teleport>

    <button
      type="button"
      class="tb-btn"
      :class="selection.allSelected ? 'text-accent' : ''"
      :title="selection.allSelected ? t.toolbar.deselectTitle : t.toolbar.selectAllTitle"
      :aria-pressed="selection.allSelected"
      @mousedown.prevent
      @click="toggleSelectAll"
    >
      {{ selection.allSelected ? t.toolbar.deselect : t.toolbar.selectAll }}
    </button>

    <button type="button" class="tb-btn" :title="t.toolbar.copyTitle" @click="copyAll">
      {{ t.toolbar.copy }}
    </button>

    <button
      type="button"
      class="tb-btn"
      :title="t.toolbar.pasteTitle"
      @mousedown.prevent
      @click="pasteFromClipboard"
    >
      {{ t.toolbar.paste }}
    </button>

    <button
      type="button"
      class="tb-btn text-danger disabled:text-ink-3"
      :disabled="isEmpty"
      :title="t.toolbar.clearTitle"
      @click="clearText"
    >
      {{ t.toolbar.clear }}
    </button>

    <button
      type="button"
      class="tb-btn"
      :title="`${t.toolbar.print} · ${pageFormatLabel}`"
      @click="emit('print')"
    >
      {{ t.toolbar.print }}
    </button>

    <span class="mx-1 h-5 w-px bg-line" />

    <button
      type="button"
      class="tb-btn"
      :disabled="!store.canUndo"
      :title="t.toolbar.undoTitle"
      @click="store.undo()"
    >
      ↶
    </button>
    <button
      type="button"
      class="tb-btn"
      :disabled="!store.canRedo"
      :title="t.toolbar.redoTitle"
      @click="store.redo()"
    >
      ↷
    </button>

    <span class="mx-1 h-5 w-px bg-line" />

    <TransformMenu @apply="(fn: Transform) => emit('transform', fn)" />
    <button type="button" class="tb-btn" :title="t.toolbar.findTitle" @click="emit('toggleFind')">
      {{ t.toolbar.find }}
    </button>
    <!-- KI (Schreiben/Uebersetzen) nur, wenn der Proxy konfiguriert ist (VITE_AI_ENABLED). -->
    <button
      v-if="AI_ENABLED"
      type="button"
      class="tb-btn"
      :class="props.aiOpen ? 'text-accent' : ''"
      :title="t.ai.buttonTitle"
      :aria-pressed="props.aiOpen"
      @click="emit('toggleAi')"
    >
      {{ t.ai.button }}
    </button>

    <span class="mx-1 h-5 w-px bg-line" />

    <button type="button" class="tb-btn" :title="t.toolbar.previewTitle" @click="emit('preview')">
      {{ t.toolbar.preview }}
    </button>
    <button
      type="button"
      class="tb-btn"
      :class="props.markdownOpen ? 'text-accent' : ''"
      :title="t.toolbar.markdownTitle"
      :aria-pressed="props.markdownOpen"
      @click="emit('toggleMarkdown')"
    >
      {{ t.toolbar.markdown }}
    </button>
    <button
      type="button"
      class="tb-btn"
      :class="store.settings.focusMode ? 'text-accent' : ''"
      :title="t.toolbar.focusTitle"
      @click="store.updateSettings({ focusMode: !store.settings.focusMode })"
    >
      {{ t.toolbar.focus }}
    </button>

    <button
      type="button"
      class="tb-btn"
      :title="t.toolbar.shortcutsTitle"
      :aria-label="t.toolbar.shortcutsTitle"
      @click="emit('help')"
    >
      <svg viewBox="0 0 20 14" class="h-4 w-6" fill="none" aria-hidden="true">
        <rect
          x="0.7"
          y="0.7"
          width="18.6"
          height="12.6"
          rx="2"
          stroke="currentColor"
          stroke-width="1.2"
        />
        <path
          d="M4 4h0M7 4h0M10 4h0M13 4h0M16 4h0M4 7h0M7 7h0M10 7h0M13 7h0M16 7h0M6 10h8"
          stroke="currentColor"
          stroke-width="1.6"
          stroke-linecap="round"
        />
      </svg>
    </button>

    <RouterLink :to="{ name: 'landing' }" class="tb-btn tb-start" :title="t.toolbar.startTitle">
      {{ t.toolbar.start }}
    </RouterLink>

    <input
      ref="fileInput"
      type="file"
      :accept="importAccept"
      class="hidden"
      @change="onFileChosen"
    />
    <input
      ref="imageInput"
      type="file"
      accept="image/png,image/jpeg,image/gif,image/webp"
      class="hidden"
      @change="onImageChosen"
    />
    <input
      ref="backupInput"
      type="file"
      accept=".json,application/json"
      class="hidden"
      @change="onBackupChosen"
    />
  </div>
</template>

<style scoped>
.tb-btn {
  @apply rounded-sm px-3 py-1.5 text-sm font-medium text-ink-2 transition-colors hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-40;
}
.tb-start {
  @apply border border-accent font-semibold text-accent hover:bg-accent-soft;
}
.menu-item {
  @apply block w-full rounded-sm px-2 py-1.5 text-left text-sm text-ink-2 hover:bg-surface-2;
}
</style>

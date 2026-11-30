/// <reference types="vitest" />
import { fileURLToPath, URL } from 'node:url'
import { readFileSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'
import vue from '@vitejs/plugin-vue'
import { VitePWA } from 'vite-plugin-pwa'
import { localizeHtml } from './src/utils/localizeHtml'
import { MESSAGES } from './src/i18n/messages'
import { DE_PAGES, EN_PAGES, SITE_URL } from './src/utils/enPages'

/**
 * Schreibt neben dist/index.html je Seite aus EN_PAGES eine englische Fassung mit
 * englischem <html lang>, Titel, Description, Canonical (?lang=en), hreflang sowie og:* und
 * twitter:*. nginx liefert sie für /texteditor/?lang=en, /texteditor/app?lang=en,
 * /texteditor/funktionen?lang=en und /texteditor/blog?lang=en aus, damit Crawler ohne
 * JavaScript schon im HTML Englisch sehen. Laufzeit-i18n und die deutsche index.html bleiben
 * unverändert.
 */
function localizedIndexHtml(): Plugin {
  return {
    name: 'localized-index-html',
    apply: 'build',
    enforce: 'post',
    generateBundle(_options, bundle) {
      const index = bundle['index.html']
      if (!index || index.type !== 'asset') {
        this.error('localized-index-html: index.html fehlt im Bundle')
      }
      const html =
        typeof index.source === 'string' ? index.source : new TextDecoder().decode(index.source)
      for (const { file, path, metaKey } of EN_PAGES) {
        const url = `${SITE_URL}${path}`
        this.emitFile({
          type: 'asset',
          fileName: file,
          source: localizeHtml(html, {
            lang: 'en',
            ...MESSAGES.en.landing.meta[metaKey],
            canonical: `${url}?lang=en`,
            alternates: { de: url, en: `${url}?lang=en`, 'x-default': url },
          }),
        })
      }
      // Deutsche Unterseiten (funktionen.html, blog.html): eigener Kopf statt Startseite.
      for (const { file, path, metaKey } of DE_PAGES) {
        const url = `${SITE_URL}${path}`
        this.emitFile({
          type: 'asset',
          fileName: file,
          source: localizeHtml(html, {
            lang: 'de',
            ...MESSAGES.de.landing.meta[metaKey],
            canonical: url,
            alternates: { de: url, en: `${url}?lang=en`, 'x-default': url },
          }),
        })
      }
    },
  }
}

/**
 * Bindet die globalen Seiten-Bausteine (Navigation, Footer, Cookie-Banner,
 * Consent-Mode) beim Build direkt in index.html ein. Dadurch bleibt dist/
 * selbsttragend -- kein SSI, kein zusaetzlicher Request zur Laufzeit --, waehrend
 * die Bausteine als eigene Dateien unter partials/ pflegbar bleiben.
 *
 * Ersetzt Platzhalter der Form <!--INJECT:name--> durch partials/name.html.
 */
function injectPartials(): Plugin {
  return {
    name: 'inject-partials',
    transformIndexHtml(html) {
      return html.replace(/<!--INJECT:([a-z-]+)-->/g, (_match, name: string) => {
        const file = fileURLToPath(new URL(`./partials/${name}.html`, import.meta.url))
        return readFileSync(file, 'utf8')
      })
    },
  }
}

/**
 * Basispfad der Auslieferung. Standard /texteditor/ (https://kodinitools.com/texteditor/).
 * Eine zweite, private Installation (z. B. mit KI-Funktionen und Passwortschutz)
 * baut mit VITE_BASE_PATH=/texteditor-ki/ -- deploy.sh setzt die Variable aus
 * BASE_PATH. Muss mit / beginnen und enden.
 */
const BASE = process.env.VITE_BASE_PATH || '/texteditor/'
if (!/^\/.*\/$/.test(BASE)) {
  throw new Error(`VITE_BASE_PATH muss mit / beginnen und enden, nicht "${BASE}"`)
}
const BASE_RE = BASE.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')

export default defineConfig({
  // Alle Asset-URLs in dist/index.html werden mit diesem Praefix gebaut.
  base: BASE,
  plugins: [
    vue(),
    injectPartials(),
    localizedIndexHtml(),
    /**
     * PWA / Offline. Erzeugt einen Service Worker, der die App-Shell und alle
     * gebauten Assets vorab cacht -- danach laeuft der Editor vollstaendig
     * offline (Dokumente liegen ohnehin nur lokal). Das vorhandene
     * `public/site.webmanifest` bleibt die Quelle fuers Manifest
     * (`manifest: false`).
     *
     * Updates laufen STILL: `injectRegister: 'auto'` registriert den SW ohne
     * Zutun der App, `registerType: 'prompt'` laesst eine neue Version im
     * Hintergrund warten (kein erzwungenes Neuladen, keine Hinweismeldung). Sie
     * wird uebernommen, sobald die App das naechste Mal frisch geoeffnet wird.
     */
    VitePWA({
      registerType: 'prompt',
      injectRegister: 'auto',
      manifest: false,
      workbox: {
        // Alle gebauten Dateien vorab cachen -- auch die faul geladenen
        // PDF-Chunks (jspdf/html2canvas), damit der Export offline funktioniert.
        globPatterns: ['**/*.{js,css,html,ico,svg,woff,woff2,json,webp}'],
        // Englische Sprachfassungen (*.en.html) sind nur für Crawler ohne JavaScript:
        // die App-Shell ist index.html, sie müssen nicht in den Offline-Cache.
        // Gleiches gilt für die deutschen Unterseiten-Köpfe aus DE_PAGES.
        // pdf.js (PDF-Import, nur KI-Version) ist gross und wird nur bei Bedarf
        // geladen -- nicht in den Offline-Cache.
        globIgnores: [
          '**/*.en.html',
          '**/pdfjs-*.js',
          '**/pdf.worker*',
          ...DE_PAGES.map((page) => page.file),
        ],
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        // History-Routen (z. B. /texteditor/preview) offline auf die App-Shell.
        navigateFallback: `${BASE}index.html`,
        navigateFallbackDenylist: [new RegExp(`^${BASE_RE}(sw\\.js|workbox-)`)],
        runtimeCaching: [
          {
            // Eigene Schriften (liegen unter dem Site-Root, nicht im Build).
            urlPattern: ({ url, sameOrigin }: { url: URL; sameOrigin: boolean }) =>
              sameOrigin && url.pathname.startsWith('/public/fonts/'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'kodini-fonts',
              expiration: { maxEntries: 40, maxAgeSeconds: 60 * 60 * 24 * 365 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            // Schriftliste -- nach dem Build erzeugt, daher nur zur Laufzeit.
            urlPattern: ({ url, sameOrigin }: { url: URL; sameOrigin: boolean }) =>
              sameOrigin && url.pathname === `${BASE}fonts.json`,
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'kodini-fontlist' },
          },
          {
            // App-Icons/Logo aus dem Site-Root.
            urlPattern: ({ url, sameOrigin }: { url: URL; sameOrigin: boolean }) =>
              sameOrigin && /^\/(images?|public)\//.test(url.pathname),
            handler: 'CacheFirst',
            options: {
              cacheName: 'kodini-media',
              expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 30 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
    }),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  // Entwicklung: KI-Anfragen an den lokalen Proxy (server/, Port 8787) weiterreichen,
  // so wie es nginx auf dem VPS tut. Ohne laufenden Proxy antwortet er mit 5xx.
  build: {
    rollupOptions: {
      output: {
        // pdf.js in einen eigenen, erkennbaren Chunk (siehe workbox.globIgnores).
        manualChunks(id) {
          if (id.includes('node_modules/pdfjs-dist/')) return 'pdfjs'
          return undefined
        },
      },
    },
  },
  server: {
    proxy: {
      [`${BASE}api/`]: { target: 'http://127.0.0.1:8787', changeOrigin: false },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
  },
})

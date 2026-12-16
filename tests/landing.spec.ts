import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { router as appRouter, routes } from '@/router'
import { setLocale } from '@/i18n'
import LandingView from '@/views/LandingView.vue'
import BlogView from '@/views/BlogView.vue'
import FeaturesView from '@/views/FeaturesView.vue'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

/** Breite/Hoehe einer WebP-Datei (VP8X-, VP8- oder VP8L-Chunk). */
function readWebpSize(path: string): { width: number; height: number } {
  const b = readFileSync(path)
  const chunk = b.toString('ascii', 12, 16)
  if (chunk === 'VP8X') return { width: 1 + b.readUIntLE(24, 3), height: 1 + b.readUIntLE(27, 3) }
  if (chunk === 'VP8 ')
    return { width: b.readUInt16LE(26) & 0x3fff, height: b.readUInt16LE(28) & 0x3fff }
  if (chunk === 'VP8L') {
    const bits = b.readUInt32LE(21)
    return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 }
  }
  throw new Error(`Unbekanntes WebP-Format: ${path}`)
}

const BLOG_URL = 'https://kodinitools.com/blog/texteditor-online/'

function makeRouter() {
  return createRouter({ history: createMemoryHistory(), routes })
}

async function mountAt(path: string, component: typeof LandingView) {
  const router = makeRouter()
  await router.push(path)
  await router.isReady()
  return mount(component, { global: { plugins: [router] } })
}

// jsdom kennt kein scrollTo (scrollBehavior des Routers).
beforeAll(() => {
  window.scrollTo = vi.fn() as unknown as typeof window.scrollTo
})

beforeEach(() => {
  localStorage.clear()
  setLocale('de')
})

describe('Routen', () => {
  it('Startseite unter /, Editor unter /app, Blog unter /blog', () => {
    const byName = Object.fromEntries(routes.map((r) => [r.name, r.path]))
    expect(byName.landing).toBe('/')
    expect(byName.editor).toBe('/app')
    expect(byName.features).toBe('/funktionen')
    expect(byName.blog).toBe('/blog')
    expect(byName.preview).toBe('/preview')
  })

  it('setzt Scroll-Klasse und Titel nur fuer Landing/Blog', async () => {
    await appRouter.push('/blog')
    expect(document.documentElement.classList.contains('ktx-scroll')).toBe(true)
    expect(document.title).toBe('Blog – Kodini Texteditor')
    await appRouter.push('/preview')
    expect(document.documentElement.classList.contains('ktx-scroll')).toBe(false)
  })
})

describe('LandingView', () => {
  it('zeigt die Hero-Navigation mit Start, Anwendung, Funktionen, FAQ, Anleitung, Blog', async () => {
    const wrapper = await mountAt('/', LandingView)
    const links = wrapper.findAll('.header-nav a')
    expect(links.map((a) => a.text())).toEqual([
      'Start',
      'Anwendung',
      'Funktionen',
      'FAQ',
      'Anleitung',
      'Blog',
    ])
    expect(links.map((a) => a.attributes('href'))).toEqual([
      '/',
      '/app',
      '/funktionen',
      '/#faq',
      '/#anleitung',
      '/blog',
    ])
    expect(wrapper.find('.header-nav a.active').text()).toBe('Start')
    // Anker-Ziele existieren
    expect(wrapper.find('section#faq').exists()).toBe(true)
    expect(wrapper.find('section#anleitung').exists()).toBe(true)
  })

  it('markiert FAQ als aktiv, wenn der Hash #faq ist', async () => {
    const wrapper = await mountAt('/#faq', LandingView)
    expect(wrapper.find('.header-nav a.active').text()).toBe('FAQ')
  })

  it('klappt FAQ-Eintraege auf und zu', async () => {
    const wrapper = await mountAt('/', LandingView)
    const button = wrapper.find('.faq-question')
    expect(button.attributes('aria-expanded')).toBe('false')
    await button.trigger('click')
    expect(button.attributes('aria-expanded')).toBe('true')
    expect(wrapper.find('.faq-item').classes()).toContain('active')
    await button.trigger('click')
    expect(button.attributes('aria-expanded')).toBe('false')
  })

  it('folgt dem Sprachwechsel', async () => {
    const wrapper = await mountAt('/', LandingView)
    setLocale('en')
    await flushPromises()
    expect(wrapper.find('.header-nav a').text()).toBe('Home')
  })

  it('zeigt die FAQ zu den Textwerkzeugen und den Sicherungshinweis', async () => {
    const wrapper = await mountAt('/', LandingView)
    const questions = wrapper.findAll('.faq-question').map((b) => b.text())
    expect(questions).toContain('Welche Textwerkzeuge sind im Editor integriert?')
    const answers = wrapper.findAll('.faq-answer p').map((p) => p.text())
    expect(answers.some((a) => a.includes('Browser-Caches'))).toBe(true)
  })

  it('verlinkt unter dem CTA die passenden KodiniTools (DE und EN)', async () => {
    const wrapper = await mountAt('/', LandingView)
    const section = wrapper.find('section#tools')
    expect(section.exists()).toBe(true)
    expect(section.find('.section-title').text()).toBe('Passende KodiniTools für deinen Workflow')
    const links = section.findAll('a.related-tool-link')
    expect(links.map((a) => a.attributes('href'))).toEqual([
      'https://kodinitools.com/pdf-editor/',
      'https://kodinitools.com/bildkonverter/',
      'https://kodinitools.com/favicon-tool/',
    ])
    expect(links.every((a) => a.text() === 'Tool öffnen')).toBe(true)
    // Der Block steht nach dem CTA am Seitenende
    const sections = wrapper.findAll('section').map((s) => s.classes()[0])
    expect(sections.indexOf('related-tools')).toBeGreaterThan(sections.indexOf('cta-section'))

    setLocale('en')
    await flushPromises()
    expect(wrapper.find('section#tools .section-title').text()).toBe(
      'KodiniTools that fit your workflow',
    )
    expect(wrapper.find('section#tools a.related-tool-link').attributes('href')).toBe(
      'https://kodinitools.com/pdf-editor/?lang=en',
    )
  })
})

describe('BlogView', () => {
  it('verlinkt den Blogbeitrag in neuem Tab', async () => {
    const wrapper = await mountAt('/blog', BlogView)
    const card = wrapper.find('a.blog-card')
    expect(card.attributes('href')).toBe(BLOG_URL)
    expect(card.attributes('target')).toBe('_blank')
    expect(card.attributes('rel')).toContain('noopener')
    expect(wrapper.find('.header-nav a.active').text()).toBe('Blog')
  })

  it('zeigt "Aus dem Blog" mit Karte (Bild, Kategorie, Datum, Titel, Artikel lesen)', async () => {
    const wrapper = await mountAt('/blog', BlogView)
    expect(wrapper.find('h1.section-title').text()).toBe('Aus dem Blog')
    const card = wrapper.find('a.blog-card')
    expect(card.find('.blog-card-media img').attributes('src')).toBe(
      'https://kodinitools.com/image/texteditor-de.png',
    )
    expect(card.find('.blog-card-tag').text()).toBe('Text')
    expect(card.find('.blog-card-meta').text()).toBe('16. September 2026 · 5 Min.')
    expect(card.find('.blog-card-link').text()).toBe('Artikel lesen')
  })

  it('nutzt auf Englisch den englischen Artikel und das englische Bild', async () => {
    const wrapper = await mountAt('/blog', BlogView)
    setLocale('en')
    await flushPromises()
    const card = wrapper.find('a.blog-card')
    expect(card.attributes('href')).toBe('https://kodinitools.com/en/blog/online-text-editor/')
    expect(card.find('img').attributes('src')).toBe(
      'https://kodinitools.com/image/texteditor-en.png',
    )
    expect(card.find('.blog-card-meta').text()).toBe('September 16, 2026 · 5 min')
  })
})

describe('FeaturesView', () => {
  it('folgt dem Aufbau der Visualizer-Funktionsseite (Hero, Uebersicht, TOC, Abschnitte)', async () => {
    const wrapper = await mountAt('/funktionen', FeaturesView)
    expect(wrapper.find('.header-nav a.active').text()).toBe('Funktionen')
    expect(wrapper.find('.blog-hero h1').text()).toBe('Alles, was der Kodini Texteditor kann')
    expect(wrapper.findAll('.stat-item')).toHaveLength(4)
    expect(wrapper.findAll('.overview-card')).toHaveLength(4)
    const tocIds = wrapper.findAll('.toc-link').map((a) => a.attributes('href')!.slice(1))
    expect(tocIds.length).toBeGreaterThan(5)
    for (const id of tocIds) expect(wrapper.find(`section#${id}`).exists()).toBe(true)
    for (const card of wrapper.findAll('.overview-card')) {
      expect(wrapper.find(`section${card.attributes('href')}`).exists()).toBe(true)
    }
    expect(wrapper.find('.toc-cta').attributes('href')).toBe('/app')
  })
})

describe('EditorToolbar', () => {
  it('verlinkt mit "Start" zur Startseite', async () => {
    const { createPinia, setActivePinia } = await import('pinia')
    const { default: EditorToolbar } = await import('@/components/EditorToolbar.vue')
    const pinia = createPinia()
    setActivePinia(pinia)
    const router = makeRouter()
    await router.push('/app')
    await router.isReady()
    const wrapper = mount(EditorToolbar, {
      props: { editor: null, selection: {} as never },
      global: { plugins: [router, pinia] },
    })
    const start = wrapper.find('a.tb-start')
    expect(start.text()).toBe('Start')
    expect(start.attributes('href')).toBe('/')
    expect(start.attributes('title')).toBe('Zur Startseite')
  })
})

describe('Hero-Bild', () => {
  it('zeigt in beiden Themes dasselbe Bild', async () => {
    document.documentElement.setAttribute('data-theme', 'light')
    const wrapper = await mountAt('/', LandingView)
    const img = () => wrapper.find('img.hero-image')
    expect(img().attributes('src')).toBe('/texteditor/image/hero.webp')
    document.documentElement.setAttribute('data-theme', 'dark')
    await flushPromises()
    expect(img().attributes('src')).toBe('/texteditor/image/hero.webp')
    wrapper.unmount()
  })

  it('width/height entsprechen dem echten Seitenverhaeltnis 1:1 der Datei', async () => {
    // Lighthouse (Best Practices) bemaengelt sonst "Bilder mit falschem
    // Seitenverhaeltnis"; stimmige Attribute reservieren zudem die richtige
    // Hoehe vor dem Laden (kein Layout-Shift).
    const wrapper = await mountAt('/', LandingView)
    const img = wrapper.find('img.hero-image')
    const width = Number(img.attributes('width'))
    const height = Number(img.attributes('height'))
    expect(width / height).toBe(1)
    const file = readWebpSize(join(__dirname, '..', 'public', 'image', 'hero.webp'))
    expect(width / height).toBeCloseTo(file.width / file.height, 2)
    wrapper.unmount()
  })

  it('blendet den Bildbereich aus, wenn die Datei fehlt', async () => {
    const wrapper = await mountAt('/', LandingView)
    await wrapper.find('img.hero-image').trigger('error')
    expect(wrapper.find('.hero-visual').exists()).toBe(false)
  })
})

describe('blogArticles', () => {
  it('formatiert Datum je Sprache und sortiert neueste zuerst', async () => {
    const { formatBlogDate, getBlogArticlesNewestFirst } = await import('@/data/blogArticles')
    expect(formatBlogDate('2026-09-21', 'de')).toBe('21. September 2026')
    expect(formatBlogDate('2026-09-21', 'en')).toBe('September 21, 2026')
    expect(formatBlogDate('kein-datum', 'de')).toBe('kein-datum')
    expect(getBlogArticlesNewestFirst()[0]!.url.de).toBe(BLOG_URL)
  })
})

describe('Sprach-URLs (?lang=en)', () => {
  it('Canonical und hreflang folgen Route und Sprache', async () => {
    const canonical = (): string | null | undefined =>
      document.querySelector('link[rel="canonical"]')?.getAttribute('href')
    const alternates = (): string[] =>
      [...document.querySelectorAll('link[rel="alternate"][hreflang]')].map(
        (l) => `${l.getAttribute('hreflang')}=${l.getAttribute('href')}`,
      )
    document.head.innerHTML =
      '<link rel="canonical" href="https://kodinitools.com/texteditor/" /><meta name="description" content="" /><meta name="robots" content="" />'
    setLocale('de')
    await appRouter.push('/funktionen')
    await appRouter.isReady()
    expect(canonical()).toBe('https://kodinitools.com/texteditor/funktionen')
    expect(alternates()).toEqual([
      'de=https://kodinitools.com/texteditor/funktionen',
      'en=https://kodinitools.com/texteditor/funktionen?lang=en',
      'x-default=https://kodinitools.com/texteditor/funktionen',
    ])
    setLocale('en')
    await new Promise((r) => setTimeout(r))
    expect(canonical()).toBe('https://kodinitools.com/texteditor/funktionen?lang=en')
    expect(document.documentElement.lang).toBe('en')
    await appRouter.push('/app')
    expect(document.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe(
      'index, follow',
    )
    expect(canonical()).toBe('https://kodinitools.com/texteditor/app?lang=en')
    expect(alternates()).toEqual([
      'de=https://kodinitools.com/texteditor/app',
      'en=https://kodinitools.com/texteditor/app?lang=en',
      'x-default=https://kodinitools.com/texteditor/app',
    ])
    setLocale('de')
  })
})

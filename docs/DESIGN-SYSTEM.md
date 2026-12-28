# Design-System des Kodini Texteditors

Diese Markdown-Fassung ist aus der Artifact-Version 5.1 der Doku abgeleitet; die Artifact-Fassung wird wöchentlich aktualisiert und ist die führende Quelle.

Extrahiert aus dem Repository `KodiniTools/Text-Editor`. Jeder Wert nennt seine Quelle als `datei:zeile`. Werte, die nicht direkt im Code stehen, sondern abgeleitet oder gezählt sind, tragen die Markierung **[Annahme]**.

|         |                                                                                                                                                                                                                                                                                                                       |
| ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Stand   | 2026-12-28                                                                                                                                                                                                                                                                                                            |
| Commit  | `8c5ce61` (main, nach Merge #122)                                                                                                                                                                                                                                                                                     |
| Stack   | Vue 3.4 · Tailwind 3.4 · Vite 5 · Pinia 2 · Vitest 2                                                                                                                                                                                                                                                                  |
| Version | 5.1 (v5 vom 2026-12-21 auf `3a573d6`; v4.1 vom 2026-12-07 auf `3008010`; v4 vom 2026-11-30 auf `9f8a110`; v3 vom 2026-11-23 auf `33e97d0`; v2.3 vom 2026-11-16 auf `aec1eb8`; v2.2 vom 2026-11-02 auf `dba5301`; v2.1 vom 2026-10-19 auf `02b6e2d`; v2 vom 2026-10-12 auf `0a9208b`; v1 vom 2026-10-06 auf `f09f3b3`) |

Inhalt:

0. [0 Was sich seit v1 geändert hat](#0-was-sich-seit-v1-geändert-hat)
1. [1 Überblick & Architektur](#1-überblick--architektur)
2. [2 Farben](#2-farben)
3. [3 Typografie](#3-typografie)
4. [4 Abstände & Größen](#4-abstände--größen)
5. [5 Radien](#5-radien)
6. [6 Schatten, Fokus & Motion](#6-schatten-fokus--motion)
7. [7 Breakpoints & Media Queries](#7-breakpoints--media-queries)
8. [8 Ebenen (z-index)](#8-ebenen-z-index)
9. [9 Komponenten-Inventar](#9-komponenten-inventar)
10. [10 Hartkodierte & inkonsistente Werte](#10-hartkodierte--inkonsistente-werte)
11. [11 Methodik & Quellen](#11-methodik--quellen)

---

## 0 Was sich seit v1 geändert hat

Zwischen `f09f3b3` und `0a9208b` wurden zwei Pull Requests gemerged (#72 Doku, #73 Migration), zusammen 63 Dateien, +4851/−1333 Zeilen. Die Migration ersetzt das gesamte in v1 beschriebene System; diese Fassung ist deshalb eine Neuerhebung, kein Delta.

### Kurzfassung

- **Eine Stilwelt statt drei.** Editor, Landing, Features und Blog laufen auf denselben Tokens `--ds-*` aus `src/design-system/tokens-v2.css`. Die alte `zinc`-Umbiegung, alle `dark:`-Varianten, die Landing-Verläufe und das Visualizer-CSS sind weg.
- **Tokens v2 sind eine Kopie** aus dem Collage Maker (Stand `9dc4eca`), der sie aus dem Playlist Generator (`89bb48e`) hat (`src/design-system/README.md:3-8`). Pflegeort ist dort, nicht hier.
- **Gold ist jetzt auch hell der Akzent** (`#c9984d`, `tokens-v2.css:127`); Blau `#014f99` gibt es nur noch in den vendored Partials.
- **11 Ui-Bausteine** unter `src/components/ui/` ersetzen Dialog, Toast, kbd und die meisten lokalen Button-Klassen. Werkzeug-, Format- und Tab-Leiste bleiben eigenes Markup auf denselben Tokens (`src/components/ui/README.md:48-52`).
- **Wächter-Tests** verhindern die Rückkehr der alten Welt: `tests/designTokens.spec.ts` (20 Tests), `tests/buttonContrast.spec.ts` (3), `src/design-system/__tests__/tokens-v2.spec.ts` (17). Alle 40 laufen auf `0a9208b` grün.
- **Supreme** liegt jetzt gebündelt in drei Gewichten (400/500/700) unter `src/assets/fonts/` statt als einzelner Regular-Schnitt vom Server.
- **Befunde:** von 17 (3 kritisch) auf 13 offene (0 kritisch, 7 Warnung, 6 Hinweis). Erledigt sind unter anderem die drei Farbsysteme, die Tailwind-Grau-Literale, die Radien- und Schattenstreuung, Supreme nur als Regular, die fünf lokalen Button-Definitionen und die Toast-/Fehlerfarben ohne Token. Die Partials, die Dokument-/Export-Farben und die doppelt gepflegte Popover-Breite bleiben.
- **Neu dazugekommen:** die Mono-Schrift aus den Tokens wird nirgends geladen (10.6).
- **Version 2.1 (2026-10-19):** PR #74 hat `docs/DESIGN-SYSTEM.md` auf diesen Stand gebracht; Befund 10.8 ist damit erledigt. Tailwind-Config, globale Styles, `index.html` und alle Vue-Komponenten sind seit `0a9208b` unverändert, alle Quellenangaben gelten weiter.
- **Version 2.2 (2026-11-02):** PR #75 (Teilen über Web Share API), #76 (Bilder im Druck) und #77 (englische Fassung unter `?lang=en`) ändern keine Tokens, Tailwind-Config oder globalen Stilregeln. Neu im Inventar ist das Dropdown „Teilen“ in der Werkzeugleiste (`src/components/EditorToolbar.vue:391-431`), ein Klon des Speichern-Menüs auf denselben Klassen. `#print-root` bekommt einen Container mit absolut platzierten Bildern (seit PR #93 in `src/components/PrintRoot.vue:27-37`, `src/utils/printLayout.ts`, keine Farbliterale). Zeilenangaben für `EditorToolbar.vue` und `EditorView.vue` wurden nachgezogen; Befunde unverändert (13 offen).
- **Version 2.3 (2026-11-16):** PR #80 (Speichern-unter-Dialog), #81 (robots), #82/#83 (Layout-Shift Landing). Neu im Inventar ist `src/components/SaveDialog.vue`, der erste Verbund nur aus Ui-Bausteinen; damit sind `UiTextField` und `UiCallout` erstmals in Gebrauch (Befund 10.14: vier statt sechs ungenutzt). `index.html:2,38-52` setzt `html.ktx-scroll` vor dem ersten Paint, die Prerender-Hülle wächst auf `min-height: 100vh` (`index.html:128`), das Hero-Bild bekommt sein echtes Seitenverhältnis 640×905 (`LandingView.vue:60-60`). Keine Token-, Tailwind- oder style.css-Änderung; Zeilenangaben für EditorToolbar.vue, EditorView.vue, index.html und ui/README.md nachgezogen. Befunde unverändert (13 offen).
- **Version 3 (2026-11-23):** PR #85/#86/#88 (SEO, englische Seiten), #87 (Cookie-Banner und Consent Mode entfernt), #89–#91 (Design-Modernisierung Etappen 1–4), #92 (Zoom-Regler), #93 (Druck aus der Vorschau). Größte Änderung seit v2: eine **zweite Stilschicht** aus vier Dateien `src/styles/kodini-layout.css · kodini-header.css · kodini-controls.css · kodini-document.css` legt sich über Landing, Navigation, Leisten und Schreibfläche. Sie bringt sechs eigene Variablen `--kt-layout-*` mit sechs Hex-Literalen außerhalb von `tokens-v2.css` (Abschnitt 2.5), einen zweiten Akzent `#f2c77d` / `#79521c` für Hover, aktive Zustände und Fokus, Verläufe und `color-mix()` zurück in die Oberfläche sowie eine Hover-Skalierung des Zoom-Knopfs. Neu im Inventar: `src/components/PrintRoot.vue` (gemeinsamer `#print-root` für Editor und Vorschau), Logo-Bild und Editor-Link in der Landing-Navigation, Zoom-Regler mit 2px-Spur und `NumberStepper`. Der Cookie-Banner ist weg; die Partials sind nur noch Nav und Footer. Hex-Literale 15 → 21, Befunde 13 → 16 offen (neu 10.15–10.17), Zeilenangaben für 15 Dateien nachgezogen. Tokens v2, Tailwind-Config und die 40 Wächter-Tests sind unverändert und grün.
- **Version 4 (2026-11-30):** PR #94/#96/#97 (ein Hero-Bild 1:1 für beide Themes, Logo aus dem Texteditor-Header, `useDocumentTheme` entfernt), #98–#101 (Design-Umbau Etappen 1–5 aus ZIP), #102 (Landing-Feinschliff und Goldverlauf), #103 (Nav-Fix), #104 (Fehlerbehebungen), #105–#109 (KI-Funktionen über Server-Proxy). Die Redesign-Schicht wächst von 6 auf **16 eigene Variablen**: neu sind `--kt-gold-1…3` mit `--kt-gold-gradient` / `-hover` und fünf `--kt-landing-*` (Abschnitt 2.5). **Alle Gold-Schaltflächen** (Landing, Header-Tab „Anwendung“, aktive Sprache, Dialog-Primäraktionen, Vorschau-Drucken) tragen jetzt einen dreistufigen Verlauf `#9c6c26 → #7a5218 → #4a2f0a` mit weißer Schrift statt `--ds-accent` / `--ds-on-accent` (neuer Befund 10.18). Die Landing hat eigene Farben: Hintergrund `#0a1324` / `#f6f5f1` mit zwei Lichtverläufen, Titel in heading-accent, Hervorhebung im Logo-Blau `#48a0d8` / `#0058a0`, Untertitel Cyan `#69d7e9` / `#086a80`. `--kt-layout-heading-accent` ist jetzt `#d4a257` / `#80551c` (v3: `#f2c77d` / `#79521c`), die Maße `--kt-layout-width` 1240 und `--kt-layout-gutter clamp(12px, 3vw, 24px)`. Landing und Editor-Leisten setzen `--ds-weight-medium/semibold/bold` auf 400 (Supreme Regular). Das A4-Blatt ist in beiden Themes weiß (`#fff`, Text `#202e41`, Links `#0f5aa8`). Neu im Inventar: `src/components/AiPanel.vue` (nutzt erstmals `UiSegmentedControl` und `UiSelect`, Befund 10.14: zwei statt vier ungenutzt) und der KI-Knopf in der Werkzeugleiste. Hex-Literale 21 → 33, Verläufe 4 → 15, `color-mix()` 1 → 4; Befunde 16 → 17 offen. Tokens v2, Tailwind-Config, `style.css` und `index.html` sind unverändert; die 40 Wächter-Tests laufen grün.
- **Version 4.1 (2026-12-07):** PR #110 (diese Doku als Markdown), #111 (PDF öffnen, nur KI-Version), #112 (Navigation und Footer per SSI), #113 (Alt-Text der Blog-Kartenbilder). Keine Änderung an Tokens, Tailwind-Config, `style.css` oder `src/styles/`. Wichtigste Änderung: **die Partials liegen nicht mehr im Repo**. `partials/nav.html` und `footer.html` sind gelöscht; nginx setzt beide per SSI ein (`index.html:188,236`), ohne SSI lädt `src/utils/globalNav.ts` nur die Navigation vom Server nach. Abschnitt 2.4, 9.4 und Befund 10.1 beschreiben deshalb einen Stand, der im Repo nicht mehr prüfbar ist; die alten Quellenangaben in `nav.html` / `footer.html` sind als Annahme markiert. Im Inventar: PDF als Öffnen- und Drop-Ziel in der KI-Version (`EditorToolbar.vue:144-157 · EditorView.vue:221-226`, Drop-Hinweis `EditorView.vue:519`), keine neuen Klassen oder Farben. Zeilenangaben für `EditorToolbar.vue` und `EditorView.vue` nachgezogen; dabei veraltete Angaben in deren Inventar-Blöcken (aus v3 übernommen) korrigiert. Befunde unverändert (17 offen), Hex-Zählung unverändert.
- **Version 5.1 (2026-12-28):** PR #121 (Markdown 5), #122 (Vorschau-Hinweis, Fokus beim Umbenennen, Meldungen über dem Chat-Knopf). Keine Änderung an Tokens, Tailwind-Config, `style.css` oder `src/styles/`. Einzige Stiländerung: der Toast-Stapel sitzt jetzt `bottom-[5.5rem]` statt `bottom-4`, damit der Chat-Knopf der Website (unten rechts, bis 76 px) keine Meldungen verdeckt (`ToastHost.vue:24`); ein weiterer Tailwind-Sonderwert, kein Token. Neu `src/utils/openInNewTab.ts` (ohne Stil). Zeilenangaben für `DocumentTabs.vue`, `ToastHost.vue` und `EditorView.vue` nachgezogen; dabei veraltete Angaben im DocumentTabs-Block (seit v3 um 6 Zeilen versetzt) korrigiert. Befunde unverändert (17 offen, 2 erledigt), Hex-Zählung unverändert.
- **Version 5 (2026-12-21):** PR #114 (Markdown 4.1), #115 (alle gefüllten Buttons Hellgold, barrierefrei), #116 (Sprachumschalter nicht mehr lokal gestylt), #117 (Druck ohne Browser-Kopf- und Fußzeilen), #118 (Tool-Verlinkung, FAQ, Du-Form, dekorative Icons entfernt), #120 (SEO: „Online-Texteditor“ in H1, Title und Description). Wichtigste Änderung: **ein drittes Variablen-Set `--btn-gold-*`** in der neuen Datei `src/styles/kodini-buttons-gold.css` (23 Variablen, in beiden Themes deklariert, auch auf `.light-theme`; als letztes Stylesheet importiert, `main.ts:10`). Alle gefüllten Aktions-Buttons (Landing-CTA, Header-Knopf „Anwendung“, Features-CTA, `UiButton` / `UiIconButton` primary in `#app` und `#modal-portal`) sind jetzt Hellgold: dunkel `#f1deba → #e3c798 → #d3ab6f` mit Schrift `#2a1a04`, hell `#f7e8c9 → #ecd6ae → #dcba85` mit weißer Schrift und 1-px-Kontur `#2a1a04` per `text-shadow`; eigener Kontrasttest `tests/buttonsGold.spec.ts` (9 Tests). Der Dunkelgold-Verlauf `--kt-gold-*` (`#9c6c26 → #4a2f0a`) und seine Overrides in Header, Leisten und Vorschau sind entfernt; `--kt-*` 16 → 11. Befund 10.18 ist damit erledigt, der Kern lebt als 10.19 weiter. Die aktive Sprachtaste stylt die App nicht mehr. Landing und Features verlieren die dekorativen Icon-Boxen (Feature-, Übersichts-, TOC- und Abschnitts-Icons); `LandingIcon` kennt nur noch vier Icons. Neu im Inventar: Abschnitt „Weitere Textwerkzeuge“ `.related-tools` (`LandingView.vue:135-155 · landing.css:579-633`). Druck: der Rand 18 mm liegt jetzt als `padding` auf `#print-root`, `@page` ohne Rand, Inhalt in `.print-content`. Landing-Buttons 40 → 44 px. Hex-Literale 33 → 53 **[Annahme]**, Verläufe 15 → 16; Befunde 17 offen, 2 erledigt. Tokens v2 und Tailwind-Config unverändert; Zeilenangaben für 15 Dateien nachgezogen; 49 Wächter-Tests grün.

## 1 Überblick & Architektur

Es gibt **eine Quelle der Wahrheit**: 71 CSS-Variablen im Namespace `--ds-*` (`tokens-v2.css:17-112`, **[Annahme]** gezählt). Dunkel liegt auf `:root`, Hell zweimal identisch auf `.light-theme` (`tokens-v2.css:115-140`) und `:root[data-theme='light']` (`:143-168`), damit auch die Partials die Variablen lesen können. Tailwind ist nur noch Utility-Schicht für Layout; Farben, Radien, Schatten, Dauern und die Typo-Skala sind in `tailwind.config.js` auf diese Variablen gebunden.

Seit den PRs #89–#91 (Etappen 1–4 der Design-Modernisierung, 2026-11-22) und #98–#102 (Design-Umbau Etappen 1–5 und Feinschliff, 2026-11-25/26) liegt darüber eine **zweite Schicht**: fünf handgeschriebene Stylesheets unter `src/styles/kodini-*.css`, die per Klassen-Haken (`kodini-editor-shell`, `kodini-toolbar`, `kodini-tool-menu` …) in den Komponenten greifen. Sie lesen überwiegend `--ds-*`, führen aber 11 eigene Variablen `--kt-layout-*` und `--kt-landing-*` (`kodini-layout.css:2-25`) und seit PR #115 ein drittes Set `--btn-gold-*` (`kodini-buttons-gold.css:11-97`) mit eigenen Farbwerten ein, die weder in `tokens-v2.json` noch in Tailwind bekannt sind (Befunde 10.15, 10.19).

| Kennzahl                                                                                                                   | Wert    |
| -------------------------------------------------------------------------------------------------------------------------- | ------- |
| Stilwelt (vorher 3)                                                                                                        | 1       |
| Token-Variablen `--ds-*` (19 Farbe, 2 Effekt, 16 Typo, 10 Abstand, 5 Form, 3 Motion, 9 Größe, 3 Layout, 5 Ebene)           | 71      |
| Variablen `--kt-*` (6 `layout`, 5 `landing`; Hell-Werte für 8) und `--btn-gold-*` (alle mit Hell-Wert) außerhalb der Token | 11 + 23 |
| verschiedene Hex-Literale außerhalb der Token in `src/` + `index.html` (v4: 33, v3: 21, v2: 15, v1: 32) **[Annahme]**      | 53      |
| Verläufe und 4 `color-mix()` in `src/styles/kodini-*.css` (v4: 15 und 4; v3: 4 und 1); dazu 5 neue `rgb()`-Literale        | 16      |
| Ui-Bausteine + App-SFCs im Inventar                                                                                        | 11 + 22 |
| offene Befunde (0 kritisch, 10 Warnung, 7 Hinweis), 2 erledigt                                                             | 17      |

| Schicht                                                 | Datei                                                                                                                    | Zweck                                                                                                                                                                                                                                                                                                                                                                 |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Token (Laufzeit)**                                    | `src/design-system/tokens-v2.css`                                                                                        | Alle `--ds-*`; importiert als erste Zeile von `src/style.css:12`                                                                                                                                                                                                                                                                                                      |
| **Token (Daten)**                                       | `tokens-v2.json · tokens-v2.ts`                                                                                          | W3C-nahe JSON-Fassung mit `$extensions.css`; typisierter Zugriff `themeColorsV2()`, `breakpointsV2`, `controlSizesV2` (`tokens-v2.ts:23,44,52`). Außerhalb der Tests ungenutzt (Befund 10.13)                                                                                                                                                                         |
| **Tailwind-Brücke**                                     | `tailwind.config.js`                                                                                                     | Semantische Farbklassen `surface-0…3`, `line`, `ink`, `accent`, `on-accent`, `link`, Status (`:10-45`); drei Radien (`:60-67`); zwei Schatten (`:69-73`); Dauern (`:74-80`); Typo-Skala (`:83-108`); z-Ebenen (`:110-115`)                                                                                                                                            |
| **Globale Basis**                                       | `src/style.css`                                                                                                          | Supreme `@font-face`, Body/App-Shell, Angleichung der Partials, Dokument-Typografie `.editor-rich`, Druck, Touch, Bewegung                                                                                                                                                                                                                                            |
| **Ui-Bausteine**                                        | `src/components/ui/*.vue`                                                                                                | 11 Komponenten, scoped CSS ausschließlich über `--ds-*` (`ui/README.md:12-16`); ESLint-Ausnahme für optionale Props (`eslint.config.js:30-35`)                                                                                                                                                                                                                        |
| **Landing / Features / Blog**                           | `src/styles/landing.css · features.css`                                                                                  | Handgeschriebenes CSS, aber nur noch mit Token-Variablen; gekapselt unter `.landing-page` bzw. `.features-page` (`landing.css:8 · features.css:7-9`)                                                                                                                                                                                                                  |
| **Redesign-Schicht (Etappen 1–4, Umbau 1–5, Hellgold)** | `src/styles/kodini-layout.css · kodini-header.css · kodini-controls.css · kodini-document.css · kodini-buttons-gold.css` | Überschreibt Landing, Navigation, Leisten, Menüs, Dialoge, Schreibfläche, Vorschau und alle gefüllten Buttons über Klassen-Haken; eigene Variablen `--kt-layout-*`, `--kt-landing-*` (`kodini-layout.css:2-25`) und `--btn-gold-*` (`kodini-buttons-gold.css:11-97`); Import in `main.ts:7-10` bzw. `EditorView.vue:1` (controls)                                     |
| **Partials (vom Server, SSI)**                          | `/partials/nav.html · footer.html (nicht im Repo)`                                                                       | Seit PR #112 per SSI eingesetzt (`index.html:194,254`), ohne SSI Nachladen der Navigation (`src/utils/globalNav.ts`). Eigene Palette; Cookie-Banner und Consent Mode seit PR #87 entfernt. `style.css:127-235` neutralisiert Hintergründe und Textfarben per `!important`, `kodini-header.css:8-19` bindet zusätzlich die `--nav-*`-Variablen an Tokens (Befund 10.1) |

### Theme-Mechanik

- `useTheme` setzt drei Schalter gleichzeitig: `html.dark` (Altbestand für externe Skripte), `html[data-theme]` (Tokens + Partials) und `body.light-theme` (Parität zu Collage Maker / Playlist Generator) (`src/composables/useTheme.ts:49-54`).
- Ein Inline-Skript setzt `data-theme` vor dem ersten Paint aus `localStorage.theme` oder dem Systemschema (`index.html:26-37`); eine bewusste Wahl wird global geteilt (`useTheme.ts:57-63`), ein Wechsel aus der Navigation per `MutationObserver` übernommen (`useTheme.ts:68-74`).
- `useDocumentTheme` ist seit PR #97 entfernt: die Landing zeigt ein Hero-Bild `hero.webp` (1535×1535) für beide Themes (`src/views/LandingView.vue:17`), es gibt keine theme-abhängigen Bilder mehr.
- `color-scheme` folgt dem Attribut, damit native Selects und Scrollbalken mitgehen (`style.css:61-67`).
- Die Redesign-Variablen `--kt-layout-*` kennen Hell nur über `:root[data-theme='light']` (`kodini-layout.css:16-25`), nicht über `.light-theme`; sie hängen damit allein am Attribut aus `useTheme`.
- Die Hellgold-Variablen `--btn-gold-*` spiegeln Hell dagegen auf `:root[data-theme='light']` und `.light-theme` (`kodini-buttons-gold.css:52-97`) und deklarieren ihre drei Verläufe in beiden Blöcken, weil diese `var()` enthalten.
- Es gibt keine `dark:`-Varianten mehr; der Wächter `tests/designTokens.spec.ts:56-58` schlägt bei jeder an.

### Gestaltungsregeln (aus den READMEs)

- Gold ist Vollfläche nur für die Primäraktion, Fokus und aktive Zustände; eine Goldfläche pro Ansicht (`design-system/README.md:47-48 · ui/README.md:57`).
- Ein Rahmen (1px), drei Radien, Schatten nur für Overlays (Dialog, Toast, Toolbar-Popover). Hover ändert Farbe, nie Größe; keine Gradients, kein Glow, kein Blur (`design-system/README.md:48-49 · ui/README.md:55-56`). Seit dem Redesign verletzt: 16 Verläufe (Hero-Karte, Landing-Lichter, Karten, Leisten, Hellgold-Buttons), vier `color-mix()` und eine Hover-Skalierung (Befund 10.16); Gold ist als Verlauf auf allen gefüllten Buttons statt einer Goldfläche pro Ansicht (Befund 10.19).
- Destruktive Aktionen sind textbasiert (`text-danger` / `variant="danger"`), nie Vollfläche (`design-system/README.md:50 · ui/README.md:59`).
- Text auf Goldflächen ist immer `text-on-accent`; Kontrast ≥ 4.5:1 in beiden Themes wird getestet (`tests/buttonContrast.spec.ts:18-45`). Für die sichtbaren Hellgold-Buttons gilt das nicht mehr: dunkel Schrift `#2a1a04`, hell Weiß mit 1-px-Kontur, geprüft in `tests/buttonsGold.spec.ts:55-79` (Befund 10.19).

## 2 Farben

### 2.1 Token (`src/design-system/tokens-v2.css`)

Dunkel aus `:root` (`:17-46`), Hell aus `.light-theme` (`:115-140`); der Block `:root[data-theme='light']` (`:143-168`) ist Zeile für Zeile identisch. Tailwind-Klasse laut `tailwind.config.js:10-45`.

| Token                | Dunkel                 | Hell                   | Tailwind                      | Rolle                                            | Quelle dunkel · hell |
| -------------------- | ---------------------- | ---------------------- | ----------------------------- | ------------------------------------------------ | -------------------- |
| `--ds-surface-0`     | #0a1324                | #f6f5f1                | `bg-surface-0`                | Seite                                            | `:19 · :116`         |
| `--ds-surface-1`     | #111d33                | #ffffff                | `bg-surface-1`                | Panel, Karte, Leiste                             | `:20 · :117`         |
| `--ds-surface-2`     | #182741                | #f0eee8                | `bg-surface-2`                | Eingabe, Chip, Hover                             | `:21 · :118`         |
| `--ds-surface-3`     | #1f3050                | #e8e5dd                | `bg-surface-3`                | Hover auf Fläche 2                               | `:22 · :119`         |
| `--ds-border`        | #223553                | #e2dfd7                | `border-line` (auch `border`) | Rahmen, Trenner                                  | `:23 · :120`         |
| `--ds-border-strong` | #2f4668                | #cbc6ba                | `border-line-strong`          | Felder, Sekundär-Buttons                         | `:24 · :121`         |
| `--ds-text`          | #f2eee2                | #14213a                | `text-ink`                    | Text 1                                           | `:27 · :123`         |
| `--ds-text-2`        | #a7b3c4                | #3f4a60                | `text-ink-2`                  | Text 2 (Labels, Fließtext in Karten)             | `:28 · :124`         |
| `--ds-text-3`        | #8593a8                | #5f6b84                | `text-ink-3`                  | Text 3 (Hinweise, Platzhalter)                   | `:29 · :125`         |
| `--ds-accent`        | #d4a257                | #c9984d                | `bg-accent` / `text-accent`   | Primäraktion, Fokus, aktiv                       | `:32 · :127`         |
| `--ds-accent-hover`  | #e0b06a                | #b8842f                | `hover:bg-accent-hover`       | Hover der Primäraktion                           | `:33 · :128`         |
| `--ds-accent-soft`   | `rgba(212,162,87,.14)` | `rgba(201,152,77,.16)` | `bg-accent-soft`              | Auswahl, aktive Fläche, Icon-Boxen               | `:34 · :129`         |
| `--ds-on-accent`     | #0a1324                | #14213a                | `text-on-accent`              | Text auf Gold                                    | `:35 · :130`         |
| `--ds-link`          | #6aaef5                | #0f5aa8                | `text-link`                   | Links (auch im Dokument)                         | `:36 · :131`         |
| `--ds-success`       | #5fcf8a                | #177a42                | `text-success`                | Status                                           | `:39 · :133`         |
| `--ds-warning`       | #e3b341                | #9a6416                | `text-warning`                | Status                                           | `:40 · :134`         |
| `--ds-danger`        | #ef6b6b                | #c93c3c                | `text-danger`                 | Destruktiv (Text), Fehler-Toast, Bild-Löschknopf | `:41 · :135`         |
| `--ds-info`          | #6aaef5                | #0f5aa8                | `text-info`                   | Status (identisch mit link)                      | `:42 · :136`         |

Zusätzlich fest in Tailwind: `white #ffffff`, `black #000000`, `transparent`, `current` (`tailwind.config.js:11-14`). Dieselben Hintergrundfarben stehen als `theme-color` in `index.html:20-21` und als Prerender-Farben in `index.html:141-146` (Kopien, Befund 10.12).

### 2.2 Dokumentfarben (Inhalt, nicht Oberfläche)

Diese Werte landen im Dokument, im Export oder auf Papier und sind bewusst keine Theme-Token. Abweichungen zwischen Editor und Export sind Befund 10.2.

| Bedeutung                     | Wert                                | Verwendung                                                    | Quelle                                                                                              |
| ----------------------------- | ----------------------------------- | ------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Markierung (Textmarker)       | #fde68a auf #111827                 | `.editor-rich mark`, HTML-Export                              | `style.css:393-394 · exportHtml.ts:111-112`                                                         |
| Link im Dokument              | `var(--ds-link)`                    | `.editor-rich a`                                              | `style.css:399`                                                                                     |
| Link im HTML-Export           | #1d4ed8                             | `.kodini-doc a`                                               | `exportHtml.ts:117`                                                                                 |
| Zitat-Streifen Editor         | `3px solid var(--ds-border-strong)` | blockquote                                                    | `style.css:384`                                                                                     |
| Zitat-Streifen Export         | `rgba(161,161,170,.6)`              | `.kodini-doc blockquote`                                      | `exportHtml.ts:107`                                                                                 |
| Standard-Textfarbe Export/PDF | #111827                             | wenn keine eigene Textfarbe gewählt                           | `pageRenderOptions.ts:49 · useRichText.ts:311`                                                      |
| Standard-Textfarbe Druck      | #000                                | `#print-root`                                                 | `style.css:302`                                                                                     |
| Papier                        | #ffffff                             | Druck, PDF, Export; Blatt im Editor ist `var(--ds-surface-1)` | `style.css:303 · renderPages.ts:251 · exportPdf.ts:198,217 · exportHtml.ts:92 · EditorArea.vue:486` |
| Platzhalter im Editor         | `var(--ds-text-3)`                  | `.editor-rich:empty::before`                                  | `EditorArea.vue:457-460`                                                                            |

### 2.3 Textfarb-Schnellwahl im Editor

Sieben feste Hex-Werte plus „Auto“ (`src/components/FormatBar.vue:27-34`), unverändert seit v1.

| Label-Key   | Wert             | Quelle             |
| ----------- | ---------------- | ------------------ |
| colorAuto   | '' (Theme-Farbe) | `FormatBar.vue:27` |
| colorBlack  | #111827          | `FormatBar.vue:28` |
| colorGray   | #6b7280          | `FormatBar.vue:29` |
| colorRed    | #b91c1c          | `FormatBar.vue:30` |
| colorOrange | #c2410c          | `FormatBar.vue:31` |
| colorGreen  | #15803d          | `FormatBar.vue:32` |
| colorBlue   | #1d4ed8          | `FormatBar.vue:33` |
| colorViolet | #7e22ce          | `FormatBar.vue:34` |

### 2.4 Partials (vom Server, eigene Palette)

Seit PR #112 liegen Nav und Footer nicht mehr im Repo, sondern kommen per SSI vom Server; die Werte unten stammen aus der letzten Repo-Kopie (bis `9f8a110`) und sind ungeprüft gegen die Live-Fassung. Bis dahin waren sie seit v1 unverändert; der Cookie-Banner (eigene Palette, 589 Zeilen) ist mit PR #87 entfernt. Die App entfernt die Hintergründe der Partials und setzt Text- und Linkfarben aus den Tokens mit `!important` (`style.css:127-137, 196-235`); Dropdowns bekommen `surface-1` zurück (`:139-147`). Zusätzlich setzt `kodini-header.css:8-19` die `--nav-*`-Variablen der Navigation auf `--ds-*` und den Hover auf `--kt-layout-heading-accent`.

| Partial     | Hell                                                      | Dunkel                                                          | Quelle                                         |
| ----------- | --------------------------------------------------------- | --------------------------------------------------------------- | ---------------------------------------------- |
| global-nav  | `--nav-bg rgba(249,242,213,.9)`, `--accent-color #014f99` | `--nav-bg rgba(26,32,44,.9)`, `--accent-color #6366f1` (Indigo) | `nav.html:21-30 · 36-45 · 51-60 (bis 9f8a110)` |
| site-footer | bg #ffffff, Rahmen #d4c09a                                | bg #16161c, Link #AEAFB7, Hover #F2E28E                         | `footer.html:6-7,14-15,47,55 (bis 9f8a110)`    |

### 2.5 Redesign-Variablen `--kt-*` und `--btn-gold-*` (`src/styles/kodini-layout.css:2-25 · kodini-buttons-gold.css:11-97`)

11 Variablen `--kt-*` auf `:root` (dunkel), acht davon hell auf `:root[data-theme='light']` überschrieben (`:16-25`). Sie stehen außerhalb von `tokens-v2.css`, haben keine JSON-, TypeScript- oder Tailwind-Entsprechung und keinen Wächter-Test (Befund 10.15). Quellen relativ zu `kodini-layout.css`, wenn keine Datei genannt ist.

#### Layout `--kt-layout-*`

| Variable                     | Dunkel                   | Hell    | Verwendung                                                                                                                                                                                                       | Quelle                                                                                                                                          |
| ---------------------------- | ------------------------ | ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `--kt-layout-glow`           | #12364b                  | #dbeef4 | Editor-Hintergrund (radial), Hero-Karte, Feature-Karten, Header-Mischfarben, Leisten-`color-mix`, Vorschau-Desk                                                                                                  | `:3 · :17 · :29,60,172,195 · kodini-header.css:4-5 · kodini-controls.css:9 · kodini-document.css:86`                                            |
| `--kt-layout-desk`           | #0c1628                  | #e1e8ee | Schreibtisch hinter dem Blatt (Seitenmodus) und in der Vorschau                                                                                                                                                  | `:4 · :18 · EditorArea.vue:475 · kodini-document.css:84-87`                                                                                     |
| `--kt-layout-heading-accent` | #d4a257                  | #80551c | Hero-Titel, Feature-Titel; Hover, aktiv und Fokus in Nav, Leisten, Tabs, Segmenten, Suchfeld, Menüs, Seitenzahl, Drop-Karte; Zoom-Regler (zweiter Akzent neben `--ds-accent`; dunkel jetzt gleich `--ds-accent`) | `:5 · :19 · :77,162 · kodini-header.css:11,16,76,127,134 · kodini-controls.css:22,28,35,44,49,88,93,103,108,117 · kodini-document.css:40-46,91` |
| `--kt-layout-width`          | 1240px                   |         | Hero, Abschnitte, Header-Inhalt, globale Nav (neben `--ds-container` 1200)                                                                                                                                       | `:6 · :57,124 · kodini-header.css:22,91`                                                                                                        |
| `--kt-layout-gutter`         | `clamp(12px, 3vw, 24px)` |         | Seitenränder von Hero, Abschnitten und Header                                                                                                                                                                    | `:7 · :57,124-125 · kodini-header.css:22-23,83`                                                                                                 |
| `--kt-layout-section-space`  | `clamp(36px, 6vw, 72px)` |         | vertikaler Abschnittsabstand                                                                                                                                                                                     | `:8 · :125`                                                                                                                                     |

#### Hellgold `--btn-gold-*` (neu, PR #115, ersetzt `--kt-gold-*`)

23 Variablen in `src/styles/kodini-buttons-gold.css`, dunkel auf `:root` (`:11-50`), hell auf `:root[data-theme='light']` und `.light-theme` (`:52-97`). Ein `:is()`-Selektor mit Spezifität (0,3,0) wendet sie an auf `.landing-page .btn-primary`, `.landing-header .nav-link-editor`, `.features-page .toc-cta` sowie `.ui-button--primary` und `.ui-icon-button--primary` in `#app` und `#modal-portal` (`:102-120`); dazu Hover/Fokus, Aktiv, Fokusring, Disabled, Touch 44 px, `forced-colors` und `prefers-reduced-motion` (`:122-284`). Quellen relativ zu `kodini-buttons-gold.css`; Kontraste in `tests/buttonsGold.spec.ts`.

| Variable                                   | Dunkel                                                                   | Hell                                              | Verwendung                                                              | Quelle                       |
| ------------------------------------------ | ------------------------------------------------------------------------ | ------------------------------------------------- | ----------------------------------------------------------------------- | ---------------------------- |
| `--btn-gold-1 / -2 / -3`                   | #f1deba · #e3c798 · #d3ab6f                                              | #f7e8c9 · #ecd6ae · #dcba85                       | Verlaufsstopps 0 / 45 / 100 %; `-2` zusätzlich als `background-color`   | `:12-14 · :54-56 · :111`     |
| `--btn-gold-hover-1…3`                     | #e6cca0 · #d8b37a · #cc9e5c                                              | #efdcb6 · #e0c290 · #d2a96b                       | Hover und `:focus-visible`                                              | `:15-17 · :57-59`            |
| `--btn-gold-active-1…3`                    | #d8b37a · #d0a464 · #cc9e5c                                              | #e0c290 · #d2a96b · #cc9e5c                       | gedrückt (Mittelstopp 50 %)                                             | `:18-20 · :60-62`            |
| `--btn-gold-bg / -bg-hover / -bg-active`   | `linear-gradient(180deg, 1 0%, 2 45%, 3 100%)` aus den jeweiligen Stopps |                                                   | Hintergrundbild der Buttons; in beiden Blöcken deklariert               | `:21-38 · :63-80`            |
| `--btn-gold-text`                          | #2a1a04                                                                  | #ffffff                                           | Schrift; hell nur mit Kontur lesbar (Befund 10.19)                      | `:40 · :82`                  |
| `--btn-gold-ink`                           | #2a1a04                                                                  |                                                   | Konturfarbe                                                             | `:39 · :81`                  |
| `--btn-gold-contour / -icon-contour`       | `none`                                                                   | 8× `text-shadow` 1px bzw. 4× `drop-shadow` in ink | geschlossene 1-px-Kontur um Schrift und Icons                           | `:41-42 · :83-89`            |
| `--btn-gold-border`                        | #d3ab6f                                                                  | #7a5218                                           | Rahmen 1px                                                              | `:43 · :90`                  |
| `--btn-gold-focus`                         | #f1deba                                                                  | #0058a0                                           | Fokusring 3px, Abstand 3px                                              | `:44 · :91 · :163-176`       |
| `--btn-gold-shadow / -shadow-active`       | `0 6px 20px rgba(212,162,87,.22)`                                        | `0 2px 8px rgba(122,82,24,.22)`                   | Schatten; gedrückt in beiden Themes `inset 0 2px 4px rgba(42,26,4,.28)` | `:45-46 · :92-93`            |
| `--btn-gold-disabled-bg / -text / -border` | #3a3324 · #cbbd9c · #6f6045                                              | #ece4d0 · #5c4a2c · #8a7a5c                       | deaktiviert: flach, gestrichelter Rahmen, ohne Kontur                   | `:47-49 · :94-96 · :178-209` |

#### Landing `--kt-landing-*` (neu, PR #102)

| Variable                  | Dunkel                   | Hell                   | Verwendung                                                 | Quelle               |
| ------------------------- | ------------------------ | ---------------------- | ---------------------------------------------------------- | -------------------- |
| `--kt-landing-bg`         | #0a1324                  | #f6f5f1                | Seitenhintergrund der Landing (Kopie von `--ds-surface-0`) | `:9 · :20 · :34-36`  |
| `--kt-landing-light-cyan` | `rgb(105 215 233 / 16%)` | `rgb(8 106 128 / 10%)` | Lichtverlauf oben rechts, 42rem                            | `:10 · :21 · :40`    |
| `--kt-landing-light-blue` | `rgb(72 160 216 / 18%)`  | `rgb(0 88 160 / 9%)`   | Lichtverlauf oben links, 42rem                             | `:11 · :22 · :41`    |
| `--kt-landing-highlight`  | #48a0d8                  | #0058a0                | Hero-Hervorhebung „direkt im Browser“ (Logo-Blau)          | `:12 · :23 · :80-83` |
| `--kt-landing-subtitle`   | #69d7e9                  | #086a80                | Hero-Untertitel 16 px (Cyan)                               | `:13 · :24 · :85-89` |

#### Weitere Literale der Redesign-Schicht

| Wert                                  | Verwendung                                                                                | Quelle                                |
| ------------------------------------- | ----------------------------------------------------------------------------------------- | ------------------------------------- |
| #ffffff / #202e41 / #475870 / #0f5aa8 | A4-Blatt weiß in beiden Themes: Fläche, Text, Platzhalter, Links                          | `:198-212`                            |
| `0 10px 28px rgb(0 0 0 / 18%)`        | Schatten des PDF-Blatts in der Vorschau                                                   | `kodini-document.css:8-11`            |
| `18px` / `16px` / `10px`              | Radius Hero-Karte / Feature-Karten / Landing-Buttons und Header-Tabs (keine Radius-Token) | `:62,171,181 · kodini-header.css:123` |

## 3 Typografie

### 3.1 Schriftfamilien

| Rolle                                         | Stack                                                                                                                  | Quelle                                                    |
| --------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| `--ds-font-sans` (Tailwind `font-sans`, Body) | `'Supreme', sans-serif`                                                                                                | `tokens-v2.css:49 · tailwind.config.js:84 · style.css:83` |
| `@font-face Supreme`                          | 400 / 500 / 700, `woff2` aus `./assets/fonts/`, `font-display: swap`; 600 wird vom Browser synthetisiert               | `style.css:35-58`                                         |
| `--ds-font-mono` (Tailwind `font-mono`)       | `'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace`; JetBrains Mono wird nirgends geladen (Befund 10.6) | `tokens-v2.css:50 · tailwind.config.js:85`                |
| Landing-Welt                                  | `var(--ds-font-sans)` auf `.landing-page` und per `:where(h1,h2,h3,p,a,span,li,button)`                                | `landing.css:17,23-25`                                    |
| Prerender-Skelett                             | `'Supreme', ui-sans-serif, system-ui, sans-serif`                                                                      | `index.html:140`                                          |
| Partials                                      | `'Supreme', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif` (Stand bis 9f8a110)                     | `nav.html:111 · footer.html:10 (nicht mehr im Repo)`      |
| Dokumentschrift (Tailwind `font-editor`)      | `var(--editor-font)`; Standard `ui-sans-serif, system-ui, sans-serif`; kein UI-Token                                   | `tailwind.config.js:87 · style.css:21`                    |
| Eingebaute Dokumentschriften                  | Sans / Serif / Mono aus der Registry, eigene Webfonts per `fonts.json`                                                 | `src/config/fonts.ts (unverändert seit v1)`               |

### 3.2 UI-Typoskala (Token)

Sieben Stufen mit Token-Namen; Tailwind bindet `text-xs…3xl` daran und hängt die Zeilenhöhe an die Stufe (`tailwind.config.js:89-97`). `text-base`, Pixelwerte und `leading-relaxed` sind per Test verboten (`designTokens.spec.ts:78-84`). Body-Grundgröße ist `--ds-text-lg` (`style.css:84`).

| Token                    | Größe                 | Zeilenhöhe | Typische Verwendung                                                                                      | Quelle                                                                                                |
| ------------------------ | --------------------- | ---------- | -------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `--ds-text-xs`           | 12px                  | 1.5        | Labels (`.fb-label`), Statusleiste, Menü-Hinweise, Tab-Aktionen, Badge, kbd, TOC-Titel                   | `tokens-v2.css:51 · FormatBar.vue:709 · StatusBar.vue:20 · UiKbd.vue:34 · features.css:29,184`        |
| `--ds-text-sm`           | 13px                  | 1.5        | `.tb-btn`, Menüeinträge, Eingaben, Tabs, UiButton sm, Callout, Toast, Select-Label                       | `tokens-v2.css:52 · EditorToolbar.vue:599 · DocumentTabs.vue:56 · UiButton.vue:133 · UiToast.vue:134` |
| `--ds-text-md`           | 14px                  | 1.5        | UiButton md, UiSelect, UiTextField, Nav-Links, Fließtext in Karten                                       | `tokens-v2.css:53 · UiButton.vue:67 · UiSelect.vue:116 · landing.css:77,311`                          |
| `--ds-text-lg`           | 16px                  | 1.5        | Body, UiButton lg, Dialog-/Panel-Titel, Hero-Untertitel, Landing-Buttons, FAQ-Frage, Drop-Overlay-Titel  | `tokens-v2.css:54 · style.css:84 · UiDialog.vue:149 · landing.css:138,160,354 · EditorView.vue:522`   |
| `--ds-text-xl`           | 20px                  | 1.25       | Logo, Feature-Titel, Blog-Titel                                                                          | `tokens-v2.css:55 · landing.css:61,303,525`                                                           |
| `--ds-text-2xl`          | 24px                  | 1.25       | Abschnittstitel, Schrittnummer, Stat-Zahl, Artikel-Titel; Untergrenze der Hero-Clamp                     | `tokens-v2.css:56 · landing.css:237,298 · features.css:78,284`                                        |
| `--ds-text-3xl`          | 32px                  | 1.25       | Obergrenze von `clamp(2xl, 4vw, 3xl)` für Hero-, CTA- und Features-Titel                                 | `tokens-v2.css:57 · landing.css:125,564 · features.css:38,541`                                        |
| Gewichte                 | 400 / 500 / 600 / 700 | —          | `font-medium` Buttons, Labels; `font-semibold` Primär, Titel, kbd; `font-bold` Überschriften, Fett-Knopf | `tokens-v2.css:58-61 · tailwind.config.js:98-103`                                                     |
| `--ds-tracking-tight`    | −0.01em               | —          | Hero-, Abschnitts-, CTA-Titel                                                                            | `tokens-v2.css:64 · landing.css:128,241,568`                                                          |
| Letterspacing ohne Token | .04 / .05 / .08em     | —          | Blog-Tag, Stat-Label; Badge; TOC-Titel (uppercase)                                                       | `landing.css:511 · features.css:89,32,187`                                                            |

### 3.3 Dokument-Typografie (CSS-Variablen `--editor-*`)

Unverändert seit v1: Editor, Vorschau, Druck und Export lesen dieselben Variablen; `useTheme.applyTypography` schreibt sie auf `<html>` (`useTheme.ts:76-100`). Standardwerte in `style.css:18-33`: Schrift Sans-Stack, 16px, Zeilenhöhe 1.7 (zur Laufzeit ganzzahlige px, `useTheme.ts:89-91`), Laufweite 0px, Gewicht 400, Ausrichtung left; `--editor-step` = Größe × Zeilenhöhe als Grundlinienraster.

| Element (`.editor-rich`)             | Größe                                        | Gewicht         | Abstand                                                | Quelle                        |
| ------------------------------------ | -------------------------------------------- | --------------- | ------------------------------------------------------ | ----------------------------- |
| h1 / h2 / h3                         | `min(1.6em \| 1.3em \| 1.15em, step × 0.98)` | 700 / 700 / 600 | line-height 1 Schritt, padding-top 1 Schritt           | `style.css:325-342`           |
| ul / ol                              | —                                            | —               | Einzug 1.6em, verschachtelt 1.3em, Marker disc/decimal | `style.css:343-366`           |
| blockquote                           | —                                            | kursiv          | padding-left 1em, 3px Streifen `border-strong`         | `style.css:380-387`           |
| mark / a                             | —                                            | —               | Radius 2px, padding 0 1px / `--ds-link` unterstrichen  | `style.css:391-406`           |
| Markdown-Vorschau h1/h2/h3           | 1.6em / 1.3em / 1.15em                       | 700 / 600 / 600 | 1.25 / 1.3 / 1.35                                      | `MarkdownPreview.vue:94-108`  |
| Markdown-Vorschau code / pre / table | 0.9em                                        | —               | `bg-surface-2`, `rounded-sm` / `rounded-md p-3`        | `MarkdownPreview.vue:127-144` |

## 4 Abstände & Größen

### 4.1 Token

| Gruppe               | Token                                                         | Wert                                                   | Quelle                                |
| -------------------- | ------------------------------------------------------------- | ------------------------------------------------------ | ------------------------------------- |
| Abstand (4er-Raster) | `--ds-space-1 … -16`                                          | 4 · 8 · 12 · 16 · 20 · 24 · 32 · 40 · 48 · 64 px       | `tokens-v2.css:67-76`                 |
| Kontrollhöhen        | `--ds-control-sm / -md / -lg`                                 | 28 · 36 · 40 px                                        | `tokens-v2.css:91-93`                 |
| Zeilen, Leisten      | `--ds-row-height`, `--ds-topbar-height`, `--ds-player-height` | 44 · 56 · 60 px (nur row-height genutzt, Befund 10.12) | `tokens-v2.css:94-96 · style.css:531` |
| Icons                | `--ds-icon-sm / -md`, `--ds-icon-stroke`                      | 16 · 20 px · 1.75                                      | `tokens-v2.css:97-99`                 |
| Layout               | `--ds-container`, `--ds-gutter`, `--ds-gap`                   | 1200 · 24 · 20 px                                      | `tokens-v2.css:102-104`               |
| Rahmenstärke         | `--ds-border-width`                                           | 1px                                                    | `tokens-v2.css:83`                    |

Die Tailwind-Spacing-Skala (`p-2`, `gap-1.5` …) bleibt das Standard-4px-Raster von Tailwind und ist nicht an `--ds-space-*` gebunden; beide sind deckungsgleich bis 64px, nur die 6px-Stufe (`gap-1.5`, `py-1.5`) hat kein Token-Pendant.

### 4.2 Editor-App

| Ort                                       | Werte                                                                                                                                                                                                                   | Quelle                                                                                                                    |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Leisten (Tabs, Werkzeuge, Format, Status) | Tabs `px-2 gap-1`; Werkzeuge `px-2 py-1.5 gap-1`; Format `gap-x-3 gap-y-2 px-2 py-1.5`; Status `px-4 py-1.5 gap-x-4`; Werkzeuge und Format zusätzlich `padding-inline: clamp(10px, 1.5vw, 20px)`                        | `DocumentTabs.vue:50 · EditorToolbar.vue:330 · FormatBar.vue:199 · StatusBar.vue:20 · kodini-controls.css:2-6`            |
| Leisten-Knöpfe                            | `.tb-btn px-3 py-1.5` (ohne feste Höhe); `.seg-btn h-7 px-2`; Icon-Variante `h-7 w-7` mit `h-3.5 w-3.5`-SVG; Tab `px-3 py-2`                                                                                            | `EditorToolbar.vue:599 · FormatBar.vue:719,288 · DocumentTabs.vue:56`                                                     |
| Felder in Leisten                         | `.fb-select h-7 px-2`; `.stepper h-7`; `.fr-input h-7 px-2` (per Redesign `min-height: var(--ds-control-md)` = 36, Befund 10.4); Farbwähler `h-7 w-8`; Swatch `h-5 w-5`                                                 | `FormatBar.vue:712,508,490 · NumberStepper.vue:48 · FindReplace.vue:113 · kodini-controls.css:57-60`                      |
| Zoom-Regler (Seitenmodus, PR #92)         | Feld `w-24`, 18px hoch, transparent; Spur 2px `border-strong`; Knopf 12px `accent` mit 2px `surface-1`-Rand, `margin-top −5px`; daneben `NumberStepper` 2.75rem breit, Schritt 10 %, Doppelklick auf den Regler = 100 % | `style.css:428-454 · FormatBar.vue:615-640,726-727`                                                                       |
| Gruppen / Trenner                         | `.fb-group gap-1.5`; `.fb-divider mx-0.5 h-6 w-px`; Toolbar-Trenner `mx-1 h-5 w-px`                                                                                                                                     | `FormatBar.vue:706,715 · EditorToolbar.vue:478`                                                                           |
| Menüs / Popover                           | `p-1` (Speichern, Teilen), `p-2` (Werkzeuge, Link, Bild-Link); Einträge `px-2 py-1.5`; Abstand zum Anker 4px, Rand 8px, Mindesthöhe 160px                                                                               | `EditorToolbar.vue:356,605 · TransformMenu.vue:32 · FormatBar.vue:675 · EditorArea.vue:126 · useAnchoredMenu.ts:21,30,32` |
| Menübreiten                               | w-48 (192) · w-64 (256) · w-72 (288 CSS vs 280 JS)                                                                                                                                                                      | `EditorToolbar.vue:81,93,356,406 · TransformMenu.vue:14,32 · FormatBar.vue:146,675`                                       |
| Suche/Ersetzen                            | `px-4 py-3 gap-2`; Optionen `gap-3`                                                                                                                                                                                     | `FindReplace.vue:55,94`                                                                                                   |
| Markdown-Vorschau                         | Kopf `px-3 py-1.5`; Inhalt `px-6 py-5`; Absätze `mb-3`, Listen `pl-6`                                                                                                                                                   | `MarkdownPreview.vue:42,75,109-116`                                                                                       |
| Toasts                                    | Stapel `bottom-[5.5rem] right-4 gap-2` (Platz für den Chat-Knopf der Website), Breite `min(22rem, 100vw − 2rem)`; UiToast `max-width 400px`, padding `12 12 12 16`                                                      | `ToastHost.vue:24 · UiToast.vue:104-105`                                                                                  |
| Editor-Textblock (Bildschirmmodus)        | `1.25rem max(1.5rem, calc((100% − 48rem)/2))`; Lesebreite 48rem                                                                                                                                                         | `EditorArea.vue:452-454`                                                                                                  |
| Seitenmodus                               | Backdrop `padding 1rem`; Vorschau-Bühne `py-4`                                                                                                                                                                          | `EditorArea.vue:473 · PagePreview.vue:164`                                                                                |
| Fokus-Modus                               | Pills `right-4 top-4` / `bottom-4`; Scroll-Freiraum unten 84px (Konstante)                                                                                                                                              | `EditorView.vue:549,560,126`                                                                                              |
| Drop-Overlay                              | `p-6`; Karte `px-8 py-6`, per Redesign `padding-inline: clamp(12px, 4vw, 32px)`, Icon `h-9 w-9`                                                                                                                         | `EditorView.vue:507-512 · kodini-controls.css:85-90`                                                                      |
| Druck / PDF / HTML-Export                 | Seitenrand 18mm, im Druck seit PR #117 als `padding` auf `#print-root` mit `box-decoration-break: clone` (`@page` ohne Rand); HTML-Wrapper `margin 2rem auto; padding 0 1rem` (unverändert seit v1)                     | `style.css:286-292 · printLayout.ts:20-22 · renderPages.ts · exportHtml.ts`                                               |

### 4.3 Ui-Bausteine

| Komponente         | Maße                                                                                                     | Quelle                                       |
| ------------------ | -------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| UiButton           | sm 28 / md 36 / lg 40 px hoch; padding `0 12 \| 16 \| 20`; Icon 16px, gap 8                              | `UiButton.vue:59-61,129-139,147-149`         |
| UiIconButton       | 36×36 (md) / 28×28 (sm); SVG 20 / 16                                                                     | `UiIconButton.vue:52-53,67-69,106-114`       |
| UiSegmentedControl | Höhe 36 / 28; innen `padding 2px gap 2px`; Option `0 12 \| 0 8`                                          | `UiSegmentedControl.vue:100-103,114,151-157` |
| UiSelect           | Höhe 36 / 28; padding rechts `24 + 8` (Chevron 16px)                                                     | `UiSelect.vue:108-110,138,144-146`           |
| UiTextField        | Höhe 40 (`control-lg`), padding `0 12`, Label-Gap 4                                                      | `UiTextField.vue:64,78-81`                   |
| UiDialog           | Breite `min(440px, 100%)` / lg `min(720px, 100%)`; padding 20; Backdrop padding 16; Gap 12; Footer gap 8 | `UiDialog.vue:112,117,121,131,133,164`       |
| UiToast            | `max-width 400px`; gap 12; Statusstreifen links 3px                                                      | `UiToast.vue:103-107`                        |
| UiPanel            | Kopf `12 20`, Body `16 20 20`; Zähler 20px hoch                                                          | `UiPanel.vue:51,67,85`                       |
| UiCallout          | padding `8 12`, Icon 16px, gap 8                                                                         | `UiCallout.vue:70-71,81-82`                  |
| UiEmptyState       | padding `32 16`, Icon 40px, Text max 40ch                                                                | `UiEmptyState.vue:28,35-36,55`               |
| UiKbd              | min-width 24, Höhe 22, Unterkante 2px, gap 4                                                             | `UiKbd.vue:17,24-29`                         |

### 4.4 Landing / Features (Token-Werte)

| Ort                                                        | Werte                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Quelle                                                                                                   |
| ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Abschnitte                                                 | Hero / Features / Guide / FAQ / Blog / CTA `space-16 gutter` (64 24); ≥768 Hero `space-16 space-12`; ≤640 `space-12 space-5`                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | `landing.css:113,254,319,402,552,639,712`                                                                |
| Hero / Abschnitte (Redesign, überstimmt die Zeile darüber) | Hero als gerahmte Karte: Grid, 1 Spalte, ab 768 `minmax(0, 1fr) minmax(0, 1.08fr)`; Breite `min(1240, 100% − 2 × gutter)`, `padding clamp(18px, 4vw, 55px)`, Gap `clamp(16px, 4vw, 40px)`, Radius 18px, Rahmen `border-strong`; Text max 650, Bild füllt die Spalte (`max-width: none`); Titel `clamp(2.25rem, 5.25vw, 4.5rem)`, Zeilenhöhe 1.05, Laufweite −0.045em; Untertitel 16 px; Buttons 44 px hoch (PR #115), Radius 10, 16 px; Abschnittstitel 24 px, Kartentitel 16 px, Karten Radius 16; Features/Guide/FAQ/Blog `max-width 1240 + 2 × gutter`, Grids `auto-fit, minmax(min(100%, 240px), 1fr)` | `kodini-layout.css:51-140,161-191`                                                                       |
| Container-Breiten                                          | 1200 (Token) · 800 (FAQ, Features-Titel) · 700 (Hero-Text) · 600 / 550 / 500 (Untertitel, CTA) · 540 (Features-CTA) · 400 (Hero-Bild) · 320 (Bild)                                                                                                                                                                                                                                                                                                                                                                                                                                                         | `landing.css:48,320,119,559,142,249,658,224 · features.css:43,52,537`                                    |
| Hero-Navigation                                            | `space-4 gutter`; ≤640 `space-3 space-4 space-1`; Nav-Gap `gutter`, ≤768 `space-5`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | `landing.css:37,687,69,674`                                                                              |
| Karten                                                     | Feature-Card `space-8 space-6` (≤640 `space-6 space-5`); Grid-Gap `--ds-gap`; FAQ-Frage `space-5 space-6`; Blog-Body `space-6`                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | `landing.css:280,724,270,353,496`                                                                        |
| Buttons                                                    | `space-3 space-6` (12 32), gap 8; large `space-4 space-8`; Hero-Actions gap 16                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | `landing.css:157,200,147`                                                                                |
| Features-Seite                                             | Hero `space-16 gutter space-12`; Content-Grid `220px 1fr` gap 40; Artikel `space-8` (≤768 `space-6 space-4`); Grids gap 16 / 12 / 8                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | `features.css:19,165-166,266,595,110,389,457`                                                            |
| Icon-Boxen                                                 | nur noch die Schrittnummer 56px (`.step-number`, keine Token); Feature-, Übersichts-, TOC- und Abschnitts-Icons seit PR #118 entfernt                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | `landing.css:288-299`                                                                                    |
| LandingIcon-Größen                                         | 14 · 16 · 18 · 20 · 24 (Prop `size`, Standard 24; Stroke 1.75 wie `--ds-icon-stroke`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | `LandingIcon.vue:8-11 · FeaturesView.vue:107,198,215 · LandingView.vue:39,113,128,150 · BlogView.vue:77` |

### 4.5 Touch-Ziele (`@media (pointer: coarse)`)

| Element                                          | Größe                                                                                                                 | Quelle                              |
| ------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| `.tb-btn .seg-btn .fr-btn .menu-item .fb-select` | min-height var(--ds-control-lg) = 40; seg-btn min-width 40                                                            | `style.css:518-528`                 |
| `.stepper` / `.spin-btn`                         | var(--ds-row-height) = 44 / min-width 30                                                                              | `style.css:530-536`                 |
| Checkbox / Swatch / Farbwähler                   | 18×18 / 28×28 (control-sm) / 34×30                                                                                    | `style.css:538-550`                 |
| Range-Slider                                     | Knopf 16px, `margin-top −7px` (sonst 12 / −5); Spur bleibt 2px, Feld 18px                                             | `style.css:557-565,431,437,444-447` |
| Bild-Griff / -Knöpfe                             | 24×24 / 30×30 (sonst 14 / 20)                                                                                         | `EditorArea.vue:422-443`            |
| Hellgold-Buttons                                 | Landing-/Features-CTA immer 44; bei Touch Header-„Anwendung“ und UiButton primary 44 hoch, UiIconButton primary 44×44 | `kodini-buttons-gold.css:211-229`   |
| Formularfelder                                   | 16px Schrift (gegen iOS-Zoom)                                                                                         | `style.css:511-515`                 |

Hinweis: `.fr-btn` in `style.css:521` existiert nicht mehr; Suche/Ersetzen nutzt jetzt `UiButton size="sm"` (28px), der von der Touch-Regel nicht erfasst wird (Befund 10.4).

## 5 Radien

Drei Token plus voll gerundet; `rounded-xl/2xl/3xl` sind per Test verboten (`designTokens.spec.ts:66-68`). Ohne Suffix ist `rounded` = sm (`tailwind.config.js:62`).

| Token                               | Wert                                            | Verwendung                                                                                                                                                                 | Quelle                                                                                                                                                    |
| ----------------------------------- | ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `--ds-radius-sm` (`rounded-sm`)     | 6px                                             | Leisten-Knöpfe, Felder, Menüeinträge, Swatches, Tab-Aktionen, UiButton/IconButton sm, UiKbd, Code, TOC-Link, Shortcut-Item                                                 | `tokens-v2.css:79 · EditorToolbar.vue:599,605 · FormatBar.vue:712,719 · UiButton.vue:132 · UiKbd.vue:30 · features.css:203,466`                           |
| `--ds-radius-md` (`rounded-md`)     | 10px                                            | UiButton/IconButton md, UiSelect, UiTextField, UiSegmentedControl, UiToast, UiCallout, Dropdowns/Popover, Landing-Buttons, Schrittnummer, Subsection/Category/Tag-Box, pre | `tokens-v2.css:80 · UiButton.vue:63 · UiToast.vue:108 · EditorToolbar.vue:356 · landing.css:163,291 · features.css:311,395,433 · MarkdownPreview.vue:132` |
| `--ds-radius-lg` (`rounded-lg`)     | 16px                                            | UiDialog, UiPanel, Drop-Overlay-Karte, Feature-/Blog-/Overview-Karten, FAQ, Hero-Bild, Hero-Stats, TOC-Box, Artikel-Abschnitt                                              | `tokens-v2.css:81 · UiDialog.vue:123 · UiPanel.vue:43 · EditorView.vue:510 · landing.css:227,279,335,428 · features.css:66,119,179,265`                   |
| `--ds-radius-full` (`rounded-full`) | 999px                                           | Fokus-/Zoom-Pills, Seitenzahl-Badge, Blog-Tag, Badge, Tag-Pill, Panel-Zähler, Scrollbar-Daumen, Nav-Unterstrich, Listenpunkte                                              | `tokens-v2.css:82 · EditorView.vue:535,560 · PagePreview.vue:171 · landing.css:95,517 · features.css:28,447 · style.css:247`                              |
| Ohne Token                          | 2 · 3 · 4 · 5 · 9999px · 50% · `calc(sm − 2px)` | Blatt im Seitenmodus; mark; Bild-Griff (Touch 5); Link-Badge; Bild-Knöpfe; Range-Daumen; Segment-Option sm                                                                 | `EditorArea.vue:488,359,428,414,376,394 · style.css:395,448,472 · UiSegmentedControl.vue:158`                                                             |

Die Redesign-Schicht hebt Leisten-Knöpfe, Felder, Segmente und das Suchfeld von `rounded-sm` auf `--ds-radius-md` und Menüs, Popover sowie Dialoge auf `--ds-radius-lg` (`kodini-controls.css:16-19,38-41,57-60,62-66`); die Tailwind-Klassen in den Templates bleiben stehen und werden überstimmt (Befund 10.17).

## 6 Schatten, Fokus & Motion

| Token                                    | Dunkel                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Hell                                                 | Verwendung                                                                                                                                                                                                                                                                            | Quelle                                                                                                                                                                                                                          |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `--ds-shadow-overlay` (`shadow-overlay`) | `0 8px 24px rgba(0,0,0,.35)`                                                                                                                                                                                                                                                                                                                                                                                                                                                   | `0 8px 24px rgba(20,33,58,.12)`                      | UiDialog, UiToast, Dropdowns/Popover, Drop-Overlay-Karte, Fokus-/Zoom-Pills, Seitenzahl-Badge, Blatt im Seitenmodus                                                                                                                                                                   | `tokens-v2.css:46,139 · UiDialog.vue:126 · UiToast.vue:111 · EditorToolbar.vue:356 · EditorView.vue:510,535,560 · PagePreview.vue:171 · EditorArea.vue:487`                                                                     |
| `--ds-focus-ring` (`shadow-focus`)       | `0 0 0 2px surface-0, 0 0 0 4px accent` (in Light-Blöcken erneut deklariert, weil `var()` dort aufgelöst wird)                                                                                                                                                                                                                                                                                                                                                                 |                                                      | alle Ui-Bausteine, Felder, Landing-Links/-Buttons/-Karten, Range-Slider; `focus:ring-*` ist verboten. Die Redesign-Schicht setzt daneben `outline: 2px solid var(--kt-layout-heading-accent)`, `offset −2px` auf Nav-Links, Leisten-Knöpfe, Formatfelder und Tabs (zweiter Fokusstil) | `tokens-v2.css:45,138,166,12-13 · UiButton.vue:84 · FormatBar.vue:712 · landing.css:102,196 · style.css:478-483 · designTokens.spec.ts:70-72 · kodini-controls.css:26-30 · kodini-header.css:75-78 · kodini-document.css:45-48` |
| Ohne Token                               | `0 1px 3px rgb(0 0 0/.3)` ×3, `0 1px 2px rgb(0 0 0/.35)`; Backdrop `rgba(0,0,0,.5)`                                                                                                                                                                                                                                                                                                                                                                                            |                                                      | Bild-Griff, -Löschen, -Link, Link-Badge; Dialog-Hintergrund                                                                                                                                                                                                                           | `EditorArea.vue:362,381,397,417 · UiDialog.vue:113`                                                                                                                                                                             |
| Hellgold-Buttons (neu, PR #115)          | `0 6px 20px rgba(212,162,87,.22)`; Fokusring `#f1deba`                                                                                                                                                                                                                                                                                                                                                                                                                         | `0 2px 8px rgba(122,82,24,.22)`; Fokusring `#0058a0` | Schatten, gedrückt `inset 0 2px 4px rgba(42,26,4,.28)`; Fokus als 3px-Ring mit 3px Abstand (dritter Fokusstil neben `focus-ring` und heading-accent-Outline)                                                                                                                          | `kodini-buttons-gold.css:44-46,91-93,163-176`                                                                                                                                                                                   |
| Verläufe / `color-mix()` (Redesign)      | 16 Verläufe: Editor-Glow `radial-gradient(ellipse at 74% 0%, glow, transparent 48rem)`; Landing-Lichter 2× `radial-gradient(42rem …)`; Hero-Karte `linear-gradient(130deg, surface-1 46%, glow)`; Feature-Karten `160deg`; Hellgold-Buttons 3 Variablen (in beiden Themes deklariert); sekundäre Buttons 2×; Leisten `100deg` / Menüs `145deg` / Tabs+Kopf `90deg`; Drop-Overlay; Desk 2×. `color-mix(in srgb, …)` 4×: Header-Fläche und -Rahmen, Werkzeugleiste, Drop-Overlay |                                                      | Befund 10.16                                                                                                                                                                                                                                                                          | `kodini-layout.css:29,40-41,60,172,186,190,195 · kodini-controls.css:9,13,65,81-82 · kodini-document.css:57,86 · kodini-header.css:4-5 · kodini-buttons-gold.css:21-38,63-80`                                                   |
| Verboten per Test                        | `shadow-sm…2xl`, `backdrop-blur`, `bg-gradient-*`, `hover:scale`, `hover:-translate-y`                                                                                                                                                                                                                                                                                                                                                                                         |                                                      | nur Tailwind-Klassen in SFCs; CSS-Verläufe in `src/styles/` werden nicht erkannt                                                                                                                                                                                                      | `designTokens.spec.ts:60-64`                                                                                                                                                                                                    |

#### Motion

| Token                                             | Wert                                                                                   | Verwendung                                                                                                          | Quelle                                                                                |
| ------------------------------------------------- | -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| `--ds-duration` (`transition-colors`, `duration`) | 150ms                                                                                  | Hover-Farben aller Buttons, Links, Karten; Toast ein/aus                                                            | `tokens-v2.css:86 · tailwind.config.js:75 · UiButton.vue:72-75 · ToastHost.vue:49-51` |
| `--ds-duration-slow` (`duration-slow`)            | 250ms                                                                                  | Theme-Wechsel von Body, Dialog ein/aus (opacity + translateY 8px), FAQ auf/zu, FAQ-Icon 180°                        | `tokens-v2.css:87 · style.css:91-93 · UiDialog.vue:168-186 · landing.css:371,383-385` |
| `--ds-ease`                                       | `cubic-bezier(0.2, 0, 0, 1)`                                                           | Standard-Timing von Tailwind und allen Transitions                                                                  | `tokens-v2.css:88 · tailwind.config.js:78-80`                                         |
| Hover-Skalierung (neu, PR #92)                    | `transform: scale(1.15)`, `--ds-duration` / `--ds-ease`                                | Zoom-Knopf bei Hover/Aktiv; einzige Größenänderung bei Hover (Regel: „Hover ändert Farbe, nie Größe“, Befund 10.16) | `style.css:453-457`                                                                   |
| Reduzierte Bewegung                               | global `0.01ms` für alle; zusätzlich `transition: none` auf Landing/Features-Elementen | —                                                                                                                   | `style.css:568-577 · landing.css:738-747 · features.css:625-630`                      |
| Verboten per Test                                 | `duration-<zahl>`, `animate-blob`                                                      | —                                                                                                                   | `designTokens.spec.ts:62,67`                                                          |

## 7 Breakpoints & Media Queries

Die Token kennen drei Breakpoints (phone 480, tablet 768, desktop 1024; `tokens-v2.json:474-480`, als `breakpointsV2` in `tokens-v2.ts:52-56`), aber nur als JSON/TS, nicht als CSS-Variable (Media Queries können keine `var()` lesen). Das CSS nutzt zusätzlich 640 (Befund 10.5).

| Query                              | Welt                          | Wirkung                                                                                                                                                                                     | Quelle                                                                                                                     |
| ---------------------------------- | ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Tailwind `sm:` (≥640)              | Editor                        | Format-Trenner sichtbar; Shortcut-Grid 2-spaltig                                                                                                                                            | `FormatBar.vue:715 · ShortcutHelp.vue:120`                                                                                 |
| Tailwind `md:` (≥768)              | Editor                        | Markdown-Vorschau neben statt unter dem Editor                                                                                                                                              | `EditorView.vue:479,494`                                                                                                   |
| `(max-width: 640px)`               | Editor / Landing              | `.hbar-scroll` wird horizontal scrollende Zeile; Landing: Hero-Titel 2xl, Buttons volle Breite, Abschnitte `space-12 space-5`, Blog 1-spaltig                                               | `style.css:490-505 · landing.css:685-736`                                                                                  |
| `(min-width: 768px)`               | Landing                       | Hero zweispaltig, Bild sichtbar (max 400px); Redesign: Grid `minmax(0, 1fr) minmax(0, 1.08fr)`, Bild rechtsbündig und spaltenfüllend                                                        | `landing.css:635-660 · kodini-layout.css:132-140`                                                                          |
| `(max-width: 768px)`               | Landing / Features / Partials | Header gestapelt, Nav wischbar; Features: Hero, Overview, Artikel kompakter, Grids 1-spaltig, Shortcuts 2-spaltig; Redesign: Nav-Links `surface-0`, Header-Gap `space-2`, Nav `padding 4px` | `landing.css:666-683 · features.css:567-608 · kodini-header.css:143-155 · nav.html:299,585 · footer.html:84 (bis 9f8a110)` |
| `(max-width: 1024px)`              | Features                      | TOC ausgeblendet, Content 1-spaltig, Category/Overview 2-spaltig (v1: 1100)                                                                                                                 | `features.css:552-565`                                                                                                     |
| `(max-width: 480px)`               | Features / Footer             | Category/Shortcuts 1-spaltig, Stat-Trenner weg                                                                                                                                              | `features.css:610-623 · footer.html:96 (bis 9f8a110)`                                                                      |
| `(pointer: coarse)`                | Editor                        | Touch-Ziele (Abschnitt 4.5)                                                                                                                                                                 | `style.css:507-565 · EditorArea.vue:422-443`                                                                               |
| `print`                            | Editor                        | nur `#print-root` sichtbar                                                                                                                                                                  | `style.css:264-310`                                                                                                        |
| `(prefers-reduced-motion: reduce)` | alle                          | Abschnitt 6                                                                                                                                                                                 | `style.css:568 · landing.css:738 · features.css:625`                                                                       |
| `(prefers-color-scheme: dark)`     | Boot / Partials               | Initiales Theme ohne gespeicherte Wahl; Nav-Variablen                                                                                                                                       | `index.html:31 · nav.html:34 (bis 9f8a110)`                                                                                |

## 8 Ebenen (z-index)

Fünf Token (`tokens-v2.css:107-111`), vier davon als Tailwind-Klassen (`tailwind.config.js:110-115`). Alle teleportierten Ebenen liegen in `#modal-portal`, dessen eigener Stacking-Context (`z-backdrop` = 1000) sie gemeinsam über die globale Navigation hebt, aber unter dem Cookie-Banner hielt (`style.css:177-184 · App.vue:20`); seit PR #87 gibt es keinen Banner mehr, die Regel bleibt.

| z         | Token / Klasse                   | Element                                                                                                | Quelle                                                                                  |
| --------- | -------------------------------- | ------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------- |
| 1         | —                                | Hero-Inhalt                                                                                            | `landing.css:121`                                                                       |
| 5         | —                                | Frei platzierte Bilder                                                                                 | `EditorArea.vue:335`                                                                    |
| 40        | Tailwind `z-40`                  | Fokus-Pill, Zoom-Pill (absolut im Editorbereich)                                                       | `EditorView.vue:535,560`                                                                |
| 50        | Tailwind `z-50` / literal        | Drop-Overlay; Landing-Hero-Navigation (sticky)                                                         | `EditorView.vue:507 · landing.css:36`                                                   |
| 100 / 200 | —                                | Globale Navigation / ihre Dropdowns (Partial)                                                          | `nav.html:79,200 (bis 9f8a110)`                                                         |
| 500       | `--ds-z-topbar` (`z-topbar`)     | ungenutzt                                                                                              | `tokens-v2.css:107`                                                                     |
| 900       | `--ds-z-player`                  | ungenutzt (Playlist-Generator-Erbe)                                                                    | `tokens-v2.css:108`                                                                     |
| 1000      | `--ds-z-backdrop` (`z-backdrop`) | `#modal-portal`; UiDialog-Backdrop                                                                     | `style.css:183 · UiDialog.vue:108`                                                      |
| 1001      | `--ds-z-dialog` (`z-dialog`)     | Speichern-Menü, Teilen-Menü, Werkzeuge-Menü, Link-Popover, Bild-Link-Popover (alle in `#modal-portal`) | `EditorToolbar.vue:356 · TransformMenu.vue:32 · FormatBar.vue:675 · EditorArea.vue:126` |
| 9999      | `--ds-z-toast` (`z-toast`)       | Toast-Stapel                                                                                           | `ToastHost.vue:24`                                                                      |
| 10000     | —                                | tote Regel für den entfernten Cookie-Banner (Befund 10.17)                                             | `style.css:186-195`                                                                     |

## 9 Komponenten-Inventar

Alle Vue-SFCs unter `src/components` (inkl. `ui/` und `landing/`) und `src/views`. Varianten und Zustände sind aus Props, Klassen und `:class`-Bindungen abgelesen.

### 9.1 Ui-Bausteine (`src/components/ui/`)

Kopie aus dem Collage Maker ohne `UiFileList`; einzige Ergänzung ist `UiDialog size="lg"` (`ui/README.md:6-8`). Export über `ui/index.ts`, Typen in `ui/types.ts`. Jede Komponente hat einen Vitest unter `ui/__tests__/`.

#### UiButton `UiButton.vue`

- **Props:** `variant` primary · **secondary** (Standard) · ghost · danger; `size` sm · **md** · lg; `type`, `disabled`, `block`, `href` (→ `<a>`), `to` (→ RouterLink); Slot `icon` (`:31-51`)
- **Basis:** `surface-2`, `text`, Rahmen 1px transparent, `radius-md`, 36px, `text-md`, 500 (`:55-76`)
- **Varianten:** primary: accent / on-accent / 600, hover accent-hover · in #app / #modal-portal von außen Hellgold (Abschnitt 2.5) · secondary: Rahmen border-strong, hover surface-3 · ghost: transparent, text-2, hover surface-2 + text · danger: transparent, text danger, hover surface-2 (`:92-127`)
- **Zustände:** focus-visible: focus-ring · disabled: opacity .45, not-allowed (`:82-90`)
- **Größen:** sm 28px / `radius-sm` / `text-sm`; lg 40px / `text-lg` (`:129-140`)
- **Einsatz:** FindReplace, FormatBar (Link-Popover), EditorArea (Bild-Link), MarkdownPreview, EditorView (Fokus), PreviewView, UiToast, SaveDialog (ghost + primary im Footer, `SaveDialog.vue:75-80`)

#### UiIconButton `UiIconButton.vue`

- **Props:** `label` (Pflicht → aria-label + title), `variant` **ghost** · secondary · primary, `size` sm · **md**, `round`, `pressed` (→ aria-pressed), `disabled`, `type` (`:26-44`)
- **Basis:** 36×36, SVG 20px, transparent, `text-2`, `radius-md` (`:48-70`)
- **Varianten / Zustände:** ghost hover: surface-2 + text · secondary: surface-2 + border-strong · primary: accent / on-accent (in #app / #modal-portal Hellgold) · sm: 28px, SVG 16, radius-sm · round: radius-full · pressed: Rahmen + Text accent · focus-ring · disabled .45 (`:72-124`)
- **Einsatz:** UiDialog (Schließen), UiToast, FindReplace, MarkdownPreview, EditorView (Zoom ±, `size="sm" round`)

#### UiPanel `UiPanel.vue`

- **Props:** `title`, `headingLevel` **2** · 3, `count`, `padded` (Standard true); Slot `actions`; `aria-labelledby` auf `<section>` (`:25-36`)
- **Stil:** `surface-1`, Rahmen `border`, `radius-lg`; Kopf mit Trennlinie; Zähler als Pill `surface-2 / text-2 / text-xs` (`:40-90`)
- **Einsatz:** im Texteditor derzeit ohne Verwendung (nur Test) **[Annahme]** aus Import-Suche

#### UiCallout `UiCallout.vue`

- **Props:** `type` **info** · success · warning · danger; `title`; Slot default; `role="note"` (`:57-63`)
- **Stil:** `surface-2`, `text-2`, `text-sm`, `radius-md`; Status nur im Icon (info/success/warning/danger), kein farbiger Rahmen (`:67-103`)
- **Einsatz:** SaveDialog: Hinweis `type="info"`, wenn der Browser keine File System Access API hat (`SaveDialog.vue:70-72`)

#### UiEmptyState `UiEmptyState.vue`

- **Props:** `title` (Pflicht), `text`; Slots `icon`, `action` (`:16-19`)
- **Stil:** zentriert, Icon 40px `text-3`, Titel `text-lg` 600, Text `text-sm` max 40ch (`:23-62`)
- **Einsatz:** im Texteditor derzeit ohne Verwendung **[Annahme]**

#### UiSegmentedControl `UiSegmentedControl.vue`

- **Props:** `v-model` (string, Pflicht), `options` `{ value, label, disabled? }`, `label` (Pflicht → aria-label), `size` sm · **md**; Radiogroup, Pfeiltasten/Home/End (`:31-95`)
- **Stil:** Rahmen `border`, `surface-0`, `radius-md`, 36px; Option transparent, `text-2`, `text-sm` 500, `radius-sm` (`:99-129`)
- **Zustände:** active: surface-1 + border-strong + text · hover: text · focus-ring · disabled .45 · sm: 28px, text-xs, radius calc(sm − 2px) (`:131-160`)
- **Einsatz:** im Texteditor derzeit ohne Verwendung; die Formatleiste behält `.seg-btn` **[Annahme]**

#### UiSelect `UiSelect.vue`

- **Props:** `v-model` (Pflicht), `options`, `label` (Pflicht), `id`, `size` sm · **md**, `inline`, `labelHidden`, `disabled`; `$attrs` → select (`:50-68`)
- **Stil:** natives Select ohne Appearance, `surface-2`, Rahmen `border-strong`, `radius-md`, 36px, Chevron-SVG 16px `text-3` (`:106-142`)
- **Zustände:** focus-visible: Rahmen accent + focus-ring · disabled .6 · sm: 28px, radius-sm, text-sm (`:124-149`)
- **Einsatz:** im Texteditor derzeit ohne Verwendung; die Formatleiste behält `.fb-select` **[Annahme]**

#### UiTextField `UiTextField.vue`

- **Props:** `v-model`, `label` (Pflicht), `id`, `type` text · search · email · url · password, `placeholder`, `hint`, `error` (→ aria-invalid, role=alert), `disabled`, `required` (Stern in danger) (`:33-57`)
- **Stil:** 40px (`control-lg`), `surface-2`, Rahmen `border-strong`, `radius-md`, Platzhalter `text-3` (`:77-95`)
- **Zustände:** focus-visible: Rahmen accent + focus-ring · error: Rahmen danger + Fehlertext · disabled .6 (`:97-125`)
- **Einsatz:** SaveDialog: Dateiname mit `hint` (Vorschau des Ergebnisnamens) und `error` bei leerem Namen (`SaveDialog.vue:60-68`); Link-Felder nutzen weiter rohe `<input>` mit Tailwind-Klassen (`FormatBar.vue:686 · EditorArea.vue:140`)

#### UiDialog `UiDialog.vue`

- **Props / Events:** `open`, `title` (Pflicht), `description`, `closeLabel`, `id`, `size` **md** (440px) · lg (720px), `teleportTo` (Standard `body`); Slots default, `footer`; Event `close` (Esc, Backdrop-Klick, Button); Fokus wandert hinein und zurück (`:55-101`)
- **Stil:** Backdrop `fixed inset-0 z-backdrop rgba(0,0,0,.5)`; Panel `surface-1`, Rahmen, `radius-lg`, `shadow-overlay`, padding 20, max-height `100vh − 32px` (`:105-134`)
- **Transition:** `ui-dialog`: opacity + translateY(8px), `duration-slow` (`:168-186`)
- **Einsatz:** ShortcutHelp (`size="lg"`, Teleport `#modal-portal`) (`ShortcutHelp.vue:111-119`); SaveDialog (`md`, Teleport `#modal-portal`, Slot `footer`) (`SaveDialog.vue:51-82`)

#### UiToast `UiToast.vue`

- **Props / Events:** `message` (Pflicht), `type` **info** · success · error, `actionLabel`, `dismissLabel`, `dismissOnClick`; Events `action`, `dismiss`; error = `role="alert"`, sonst `status` (`:76-96`)
- **Stil:** `surface-1`, Rahmen, Statusstreifen links 3px (info / success / danger), Icon in Statusfarbe, `radius-md`, `shadow-overlay`, max 400px (`:100-153`)
- **Einsatz:** ToastHost: Stapel `fixed bottom-[5.5rem] right-4 z-toast` (seit PR #122 über dem Chat-Knopf „Kodini fragen“, bis 76 px hoch), `aria-live="polite"`, Transition `toast` (translateY .5rem ein, translateX .75rem aus, `--ds-duration`) (`ToastHost.vue:24-66`)

#### UiKbd `UiKbd.vue`

- **Props:** `keys: string[]` (`:9-11`)
- **Stil:** min 24×22, `surface-2`, Rahmen `border-strong` mit 2px Unterkante, `radius-sm`, `text-xs` 600, Schrift inherit (nicht mono) (`:20-38`)
- **Einsatz:** ShortcutHelp, EditorView (Esc-Chip) (`ShortcutHelp.vue:135 · EditorView.vue:549`)

### 9.2 Editor-Shell (eigenes Markup auf Tokens)

#### DocumentTabs `src/components/DocumentTabs.vue`

- **Leiste:** `hbar-scroll border-b border-line bg-surface-2 px-2 gap-1` (`:50`); Haken `kodini-document-tabs`, per Redesign `surface-1` (`kodini-document.css:17-19`)
- **Tab:** `px-3 py-2 text-sm border-b-2`; aktiv: border-accent text-accent; `kodini-document-tab-active` → accent-soft, heading-accent · inaktiv: border-transparent text-ink-2 · hover: text-ink · focus-visible: outline heading-accent (`:56-61 · kodini-document.css:39-48`)
- **Umbenennen-Input:** `w-28 rounded-sm border-accent bg-surface-1 text-sm focus-visible:shadow-focus`; per Doppelklick fokussiert und markiert (Funktions-Ref, PR #122) (`:69 · :25-40`)
- **Tab-Aktion ✎ / ✕:** `.tab-action rounded-sm px-1 text-xs text-ink-3 opacity-0 group-hover:opacity-100 hover:bg-surface-3`; auf Touch immer sichtbar (`:83,92 · style.css:552-555`)
- **Neu-Button „+“:** `px-3 py-2 text-lg text-ink-3 hover:text-accent` (`:103`)

#### EditorToolbar `src/components/EditorToolbar.vue`

- **Leiste:** `hbar-scroll flex-wrap gap-1 border-b border-line bg-surface-1 px-2 py-1.5` (`:330`); Haken `kodini-toolbar`: `padding-inline clamp(10px, 1.5vw, 20px)`, Scrollbar in Token-Farben (`kodini-controls.css:2-10`)
- **`.tb-btn`:** `rounded-sm px-3 py-1.5 text-sm font-medium text-ink-2 transition-colors`; hover: bg-surface-2 · disabled: opacity-40 · aktiv (Toggle): text-accent · destruktiv: text-danger, disabled text-ink-3 · Redesign: radius-md; hover / aria-expanded / aria-pressed → heading-accent auf accent-soft; focus-visible: outline heading-accent (`:598-600,345,461,510 · kodini-controls.css:16-30`)
- **`.tb-start`:** Outline-Variante: `border border-accent font-semibold text-accent hover:bg-accent-soft` (`:601-603,569`)
- **Trenner:** `mx-1 h-5 w-px bg-line` (`:478,499,518`)
- **Dropdown „Speichern“:** Teleport `#modal-portal`, `fixed z-dialog w-48 rounded-md border border-line bg-surface-1 p-1 shadow-overlay`; Position via `useAnchoredMenu(192)` (`:75-81,342-389`); Haken `kodini-tool-menu`: `border-strong`, `radius-lg` (`kodini-controls.css:62-66`)
- **Dropdown „Teilen“ (neu, PR #75):** gleiche Klassen und Breite wie „Speichern“ (`w-48`, `useAnchoredMenu(192)`), fünf `.menu-item` plus Hinweiszeile `mt-1 border-t border-line px-2 pt-1.5 text-xs text-ink-3`; Trigger `.tb-btn`, `disabled` während des Teilens und bei leerem Dokument (`:87-93,391-431`)
- **KI-Knopf (neu, PR #105):** `.tb-btn`, nur mit `VITE_AI_ENABLED`; aktiv `text-accent` + `aria-pressed` → Redesign heading-accent (`:505-516 · kodini-controls.css:21-25`)
- **`.menu-item`:** `block w-full rounded-sm px-2 py-1.5 text-left text-sm text-ink-2 hover:bg-surface-2`; Untertitel `text-xs text-ink-3`; Trennlinie `my-1 h-px bg-line` (`:604-606,362,373`)

#### SaveDialog `src/components/SaveDialog.vue` (neu, PR #80)

- **Aufbau:** Reiner Ui-Baustein-Verbund ohne eigenes CSS: `UiDialog` (md, Teleport `#modal-portal`) mit `UiTextField` für den Dateinamen, `UiCallout type="info"` als Fallback-Hinweis und zwei `UiButton` (ghost „Abbrechen“, primary „Speicherort wählen“ / „Herunterladen“) im Footer (`:51-82`)
- **Layout:** Formular `flex flex-col gap-3` (`:59`); einzige Tailwind-Klassen der Komponente
- **Einsatz:** einmal in EditorView eingehängt (`EditorView.vue:477`); alle Exporte der Werkzeugleiste und der PDF-Export laufen über `useSaveDialog().requestSave` (`EditorToolbar.vue:95-119 · EditorView.vue:335-346`)

#### TransformMenu `src/components/TransformMenu.vue`

- **Trigger:** eigene `.tb-btn`-Kopie mit `flex gap-1`, ohne disabled-Zustand (`:55-57`)
- **Menü:** `fixed z-dialog w-64 rounded-md p-2 shadow-overlay`, `useAnchoredMenu(256)`; Gruppentitel `text-xs font-semibold uppercase tracking-wide text-ink-3`; `kodini-tool-menu` wie Speichern-Menü (`:14,32,37`)
- **Eintrag:** eigene `.menu-item`-Kopie ohne Hover; Hover im Template `hover:bg-accent-soft hover:text-accent` (anders als EditorToolbar) (`:44,58-60`)

#### FormatBar `src/components/FormatBar.vue`

- **Leiste:** `hbar-scroll flex-wrap gap-x-3 gap-y-2 border-b border-line bg-surface-2 px-2 py-1.5` (`:199`); Haken `kodini-format-bar`: Verlauf `surface-1 → surface-2`, `padding-inline clamp(10px, 1.5vw, 20px)`, Fokus-Outline heading-accent auf allen Feldern (`kodini-controls.css:2-6,12-14,26-30`)
- **`.fb-group` / `.fb-label`:** `flex items-center gap-1.5` / `text-xs font-semibold text-ink-2` (`:705-710`)
- **`.fb-select`:** `h-7 rounded-sm border border-line-strong bg-surface-1 px-2 text-xs text-ink-2`; focus: border-accent · focus-visible: shadow-focus; Schriftauswahl `min-w-[10rem]` (`:711-713,205`)
- **`.fb-divider`:** `mx-0.5 hidden h-6 w-px bg-line sm:block` (`:714-716`)
- **`.seg-btn`:** `inline-flex h-7 rounded-sm border border-line-strong px-2 text-xs text-ink-2`; Icon-Variante `h-7 w-7` mit 16er-SVG; hover: bg-surface-3 · .seg-active: border-accent bg-accent-soft text-accent · aria-pressed · Redesign: radius-md, hover / aktiv heading-accent (`:718-725,288-337 · kodini-controls.css:38-45`)
- **Farb-Swatch `.fb-swatch`:** `h-5 w-5 rounded-sm border transition-colors`; gewählt: border-accent ring-2 ring-accent · sonst: border-line-strong; Auto-Swatch zeigt „A“ in `text-xs text-ink-3` (`:490-504`)
- **`.fb-color` / `.zoom-range` / Checkbox:** `h-7 w-8 rounded-sm border border-line-strong p-0.5` / `w-24 cursor-pointer` (Optik zentral in `style.css:428-481`, Abschnitt 4.2) / `accent-accent` (`:508,726-727,649`)
- **Zoom-Gruppe (PR #92):** `.fb-label` „Zoom“, Regler `.zoom-range` (Doppelklick = 100 %), `NumberStepper` mit `unit="%"`, `width="2.75rem"`, Schritt 10; ersetzt den früheren Prozent-Button (`:615-640`)
- **Link-Popover:** Teleport `#modal-portal`, `kodini-tool-menu fixed z-dialog w-72 rounded-md p-2 shadow-overlay`, `useAnchoredMenu(280)`; Eingabe roh mit `rounded-sm border-line-strong text-sm focus:border-accent focus-visible:shadow-focus`; `UiButton size="sm"` danger („Link entfernen“) + primary (`:146,672-700`)

#### NumberStepper `src/components/NumberStepper.vue`

- **Rahmen `.stepper`:** `h-7 rounded-sm border border-line-strong bg-surface-1`; Wert `text-xs tabular-nums text-ink-2` (`:48-53`)
- **`.spin-btn`:** `w-5 bg-surface-2 text-ink-3`; hover: bg-surface-3 text-ink · disabled: opacity-30; Trenner `border-line-strong` (`:102-104,58,80`)

#### FindReplace `src/components/FindReplace.vue`

- **Panel:** `border-b border-line bg-surface-2 px-4 py-3 gap-2` (`:55`)
- **`.fr-input`:** `h-7 rounded-sm border border-line-strong bg-surface-1 px-2 text-sm text-ink`; focus: border-accent · focus-visible: shadow-focus (`:111-115`)
- **Buttons:** `UiButton size="sm" variant="secondary"` (‹ › Ersetzen, Alle ersetzen); `UiIconButton size="sm"` Schließen (`:67-70,90-91`)
- **Status / Optionen:** `text-xs text-ink-3`; Checkbox-Labels `text-xs text-ink-2`, `accent-accent` (`:69,94-104`)

#### EditorArea `src/components/EditorArea.vue`

- **Modi:** Bildschirm: .plain-scroll + .plain-pad · Seite: .page-backdrop › .page-canvas › .page-sheet (`:11-15`)
- **`.editor-text`:** alle `--editor-*`-Variablen; Platzhalter per `::before` in `text-3` (`:305-316,451-454`)
- **Blatt:** `surface-1`, `shadow-overlay`, Radius 2px; per Redesign in beiden Themes `#fff` mit Text `#202e41` (`kodini-layout.css:198-212`); Backdrop `background-color: var(--kt-layout-desk, var(--ds-surface-2))`, darüber der Glow als `background-image` (`kodini-layout.css:193-196`), padding 1rem; Umbruchlinie `1px dashed border-strong` (`:462-491`); Redesign am Bildschirm: Blatt `outline 1px border-strong`, Umbruchlinie `text-3`, Bildschirmmodus `surface-1` (`kodini-document.css:3-15`)
- **Bild-Rahmen `.img-frame`:** .img-selected: outline 2px accent · .img-handle 14px accent, 2px surface-1 · .img-del 20px danger / #fff · .img-link-btn 20px surface-1 / .img-link-active accent · .img-linkbadge 18px accent; Schatten `rgb(0 0 0/.3)` literal; Touch 24/30px (`:327-437`)
- **Bild-Link-Popover:** wie Link-Popover der FormatBar (`w-64`, `kodini-tool-menu`), `UiButton` danger/primary (`:118-151,271`)

#### MarkdownPreview `src/components/MarkdownPreview.vue`

- **Panel:** `bg-surface-1`; Kopf `border-b border-line px-3 py-1.5`, Titel `text-xs font-semibold uppercase tracking-wide text-ink-2` (`:38-43`)
- **Buttons:** `UiButton size="sm" variant="ghost"` (Kopieren), `UiIconButton size="sm"` (Schließen) (`:47-56`)
- **`.md-preview`:** Typografie aus `--editor-*`; h1–h3 `text-ink`, p/Listen `text-ink-2`, a `text-link`, hr `border-line`, code/pre `bg-surface-2`, blockquote `border-l-4 border-accent`, Tabellen `border-line-strong` (`:88-152`)

#### PagePreview `src/components/PagePreview.vue`

- **Viewport:** `border-l border-line bg-surface-2`, Haken `kodini-preview-desk` → `--kt-layout-desk`; PDF-Seiten `outline 1px border-strong`; Bühne `py-4` (`:157-164 · kodini-document.css:7-11,84-87`)
- **Seitenzahl-Badge:** `absolute bottom-3 right-3 rounded-full border border-line bg-surface-1 px-3 py-1 text-xs font-medium text-ink shadow-overlay`; Redesign: `border-strong`, Text heading-accent (`:171 · kodini-document.css:89-93`)

#### StatusBar `src/components/StatusBar.vue`

- **Leiste:** `hbar-scroll gap-x-4 gap-y-1 border-t border-line bg-surface-2 px-4 py-1.5 text-xs text-ink-3` (`:20`); Haken `kodini-status-bar` → `surface-1` (`kodini-document.css:17-19`)
- **Format-Chip:** `ml-auto rounded-sm bg-surface-3 px-2 py-0.5 font-medium text-ink-2` mit 16er-SVG `h-3 w-3` (`:30-33`)

#### PrintRoot `src/components/PrintRoot.vue` (neu, PR #93)

- **Zweck:** `#print-root` mit bereinigtem HTML und absolut platzierten Bildern, eingebunden in Editor und Vorschau; ohne ihn druckte die Vorschau eine leere Seite. Keine eigenen Farben: Optik aus `@media print` (`style.css:260-310`) und den `--editor-*`-Variablen (`:25-39 · EditorView.vue:41,626 · PreviewView.vue:10,114`)
- **Seitenrand (PR #117):** Inhalt in `.print-content` (Bezugsrahmen der Bilder, `position: relative`); der Rand 18 mm liegt als `padding` mit `box-decoration-break: clone` auf `#print-root`, `@page` hat `margin: 0`, damit der Browser keine Kopf- und Fußzeilen druckt (`:27 · style.css:286-292,306-309 · printLayout.ts:20-22 · EditorView.vue:323 · PreviewView.vue:56`)

#### ToastHost · ShortcutHelp

- **ToastHost:** nur noch Stapel + Transition, Optik in `UiToast` (`ToastHost.vue:24-66`)
- **ShortcutHelp:** `UiDialog size="lg"`; Grid `gap-x-8 gap-y-5 sm:grid-cols-2`; Gruppentitel `text-xs font-semibold uppercase tracking-wide text-ink-3`; Zeile `text-sm text-ink-2` + `UiKbd` (`ShortcutHelp.vue:111-135`)

#### EditorView `src/views/EditorView.vue`

- **Seite:** `kodini-editor-shell relative flex h-full flex-col bg-surface-0 text-ink` (`min-width: 0`; Geltungsbereich der Redesign-Regeln für Leisten und Dokument); Layout Editor | Markdown ab `md:` mit `border-line` (`:440,479-497 · kodini-layout.css:142-212`)
- **Drop-Overlay:** Haken `kodini-drop-overlay` / `kodini-drop-panel`: Verlauf `accent-soft` über `color-mix(surface-0 65 %)`, Kartenrahmen und Icon heading-accent (`kodini-controls.css:79-94`); Tailwind-Basis `absolute inset-0 z-50 bg-accent-soft p-6`; Karte `rounded-lg border-2 border-dashed border-accent bg-surface-1 px-8 py-6 shadow-overlay`, Icon `h-9 w-9 text-accent`, Titel `text-lg font-semibold` (`:505-525`)
- **Fokus-Pill „Verlassen“:** `absolute right-4 top-4 z-40 rounded-full border border-line bg-surface-1 px-4 py-2 text-sm font-medium text-ink shadow-overlay hover:bg-surface-2` + `UiKbd ['Esc']` (`:532-550`)
- **Zoom-Pill:** `absolute bottom-4 left-1/2 z-40 rounded-full border border-line bg-surface-1 px-2 py-1.5 shadow-overlay`; `UiIconButton size="sm" round` ±, Wert `min-w-[3.25rem] text-sm font-medium tabular-nums`, Trenner `h-5 w-px bg-line`, `UiButton size="sm" variant="ghost"` Reset (`:558-623`)
- **Druck:** `<PrintRoot />` ersetzt den lokalen `#print-root`-Block und die Druck-Computeds (`:41,626`)

#### AiPanel (neu, PR #105–#109) `src/components/AiPanel.vue`

- **Panel:** Haken `kodini-find-panel kodini-ai-panel`, damit Leisten-Look wie Suchen & Ersetzen; `flex flex-col gap-2 border-b border-line bg-surface-2 px-4 py-3` (`:216`); lazy geladen nur mit `VITE_AI_ENABLED` (`EditorView.vue:467-474`)
- **Bausteine:** `UiSegmentedControl size="sm"` für den Modus, `UiSelect` für die Zielsprache, `UiIconButton` Schließen, `UiButton` primary / secondary / ghost (`:12,220,280,289-344`)
- **Eingaben:** `.fr-input` wie FindReplace, Anweisung als `textarea` mit `min-height 2.5rem`; Ausgabe `pre` `max-h-48 rounded-sm border-line bg-surface-1 p-2 text-sm` (`:255,318 · Style-Block`)
- **Zustände:** schreibt: blinkender Cursor 0.5em in `--ds-accent`, ohne Animation bei `prefers-reduced-motion` · Fehler / zu lang: `text-xs text-danger`, `role="alert"` · Hinweise `text-xs text-ink-3`

#### PreviewView `src/views/PreviewView.vue`

- **Kopf:** `border-b border-line bg-surface-1 px-4 py-2`; Titel `text-sm font-semibold text-ink`, Untertitel `text-xs text-ink-3`; Verlauf `surface-1 → surface-2` per Redesign (`:84-90 · kodini-document.css:55-58`)
- **Buttons:** `UiButton size="sm" variant="secondary"` (Zurück) / `variant="primary"` (Drucken, Hellgold `kodini-buttons-gold.css:102-120`); Seite `kodini-preview-view bg-surface-2`; `<PrintRoot />` für den Druck (`:82,95-103,114`)

### 9.3 Landing / Features / Blog

#### LandingLayout `src/components/landing/LandingLayout.vue` · `landing.css:11-104`

- **`.landing-page`:** `surface-0`, `text`, Supreme, `overflow-x: clip` (`landing.css:11-21`)
- **`.landing-header`:** `sticky top 0 z 50`, `surface-1`, 1px `border`; .scrolled: border-strong (`landing.css:33-45`); Redesign: `surface-0`, `.scrolled` Schatten `0 1px 0 border`, Inhalt max `--kt-layout-width` (`kodini-header.css:80-93`)
- **`.header-logo`:** nur noch Text „Texteditor“, `text-xl`, per Redesign Gewicht 400; Logo-Bild seit PR #96 entfernt (das Logo kommt aus der globalen Navigation) (`landing.css:56-64 · LandingLayout.vue:50 · kodini-header.css:95-107`)
- **`.nav-link`:** `text-md 500 text-2`; hover / .active: text · .active::after: 2px accent, radius-full · focus-visible: focus-ring (`landing.css:72-104`); Redesign: Leiste 56 px (`min-height 55px` + 1px Kante), Links als Tabs `min-height 36px`, `padding 0 12px`, Radius 10, hover / aktiv heading-accent auf `surface-2`, aktiver Tab rundum goldumrandet, kein Unterstrich; Editor-Link `.nav-link-editor` Hellgold (`kodini-header.css:109-141 · kodini-buttons-gold.css:102-120`)

#### LandingView `src/views/LandingView.vue` · `landing.css:106-633`

- **`.hero`:** Basis `min-height calc(100vh − 130px)`, Bild mit 1px Rahmen und `radius-lg` (`landing.css:107-116,221-228`); Redesign: gerahmte Karte mit Verlauf `130deg surface-1 → glow`, Titel dunkelgold (heading-accent), Hervorhebung Logo-Blau, Untertitel Cyan, ein Bild `hero.webp` 1535×1535 für beide Themes, randlos im Rahmen `surface-1 / border / radius-lg / shadow-overlay` (`LandingView.vue:17,45-53 · kodini-layout.css:51-120`)
- **`.btn-primary` / `.btn-secondary`:** Basis accent / on-accent bzw. surface-2 + border-strong, `text-lg 600`, `radius-md` (`landing.css:153-201`); Redesign: 44 px hoch, Radius 10, 16 px, Primär Hellgold (`--btn-gold-*`, Abschnitt 2.5), Sekundär Verlauf `surface-1 → surface-2` (`kodini-layout.css:177-191`)
- **`.feature-card`:** `surface-1`, 1px Rahmen, `radius-lg` (Redesign: Radius 16, Verlauf `160deg surface-1 55% → glow`, Titel 16 px heading-accent, `kodini-layout.css:161-173`); hover: border-strong; keine Icon-Box mehr (PR #118); im Ablauf Schrittnummer als 56px-Box `accent-soft / accent`, `radius-md`, `text-2xl 700` (`landing.css:276-299`)
- **`.faq-item`:** `surface-1`, Rahmen, `radius-lg`; hover: border-strong · .active: Rahmen accent, Icon 180°, Antwort max-height 300px · focus-visible: focus-ring (`landing.css:332-398`)
- **`.related-tools` (neu, PR #118):** Abschnitt `#tools` „Weitere Textwerkzeuge“: Liste aus `.feature-card`-Karten mit Titel, Beschreibung und Textlink `.related-tool-link` in `accent`, Chevron 18px um −90° gedreht; hover: unterstrichen · focus-visible: Outline 2px accent, Abstand 2px (`LandingView.vue:135-155 · landing.css:579-633`)
- **`.cta-section`:** `surface-1` mit Oberkante `border`, zentriert, Titel `clamp(2xl, 4vw, 3xl)` (`landing.css:551-577`)

#### BlogView `src/views/BlogView.vue` · `landing.css:400-548`

- **`.blog-grid`:** `repeat(auto-fit, minmax(300px, 560px))` zentriert, gap `--ds-gap` (`landing.css:414-420`)
- **`.blog-card`:** wie Feature-Card, `overflow hidden`; hover: border-strong · focus-visible: focus-ring (`landing.css:422-441`)
- **`.blog-card-media`:** 16:9, `surface-2`; Fallback `.blog-card-sheet` (flaches Blatt mit accent-Überschrift und border-strong-Linien) (`landing.css:443-490`)
- **`.blog-card-tag`:** Pill `accent-soft / accent`, `text-xs 600 uppercase`; Link `text-link 600` (`landing.css:508-548`)

#### FeaturesView `src/views/FeaturesView.vue` · `features.css`

- **`.blog-badge`:** Pill `accent-soft` mit 1px `accent`-Rahmen, `text-xs 600 uppercase` (`features.css:23-35`)
- **`.hero-stats`:** `surface-1`, Rahmen, `radius-lg`; Stat-Zahl `text-2xl 700 accent`, Label `text-xs text-3 uppercase`, Trenner 1×36px (`features.css:55-96`)
- **`.overview-card`:** 4-spaltig → 2 → 1, ohne Icon (PR #118); `surface-1`, `radius-lg`; hover: border-strong · focus-visible: focus-ring (`features.css:107-134`)
- **`.toc-link` / `.toc-cta`:** `radius-sm text-sm text-2`; hover: surface-2 + text · .active: accent-soft + accent + 600; CTA Hellgold (Abschnitt 2.5, 44 px), Basis `radius-md`; TOC-Icons entfernt (`features.css:198-252 · kodini-buttons-gold.css:102-120,212-214`)
- **`.article-section`:** `surface-1`, Rahmen, `radius-lg`, padding 32; .unique-section: border-strong · .summary-section: Rahmen accent; Kopf ohne Icon-Box seit PR #118 (`features.css:262-300,489-497`)
- **`.feature-list`:** 5px accent-Punkt; --grid · --inline · --spaced · --highlight (6px, text) (`features.css:323-374`)
- **`.subsection-block` / `.category-card` / `.highlight-box` / `.tag-box`:** alle `surface-2`, Rahmen, `radius-md`; Kategorie-Titel `text-sm 600 accent` (`features.css:308-313,377-404,430-435`)
- **`.tag-pill` / `.shortcut-item` / `.shortcut-key`:** `surface-3` + border-strong Pill; `surface-2 radius-sm`; Key `surface-3`, `font-mono text-sm`, `radius-sm` (`features.css:443-480`)

#### LandingIcon `src/components/landing/LandingIcon.vue`

- **System:** Vier Inline-SVG-Icons (`play`, `chevron`, `arrow`, `check`; elf Funktions-Icons seit PR #118 entfernt) im 24er-Raster, `stroke currentColor`; Props `size` (Standard 24) und `strokeWidth` (Standard 1.75, wie `--ds-icon-stroke`) (`:6-11`)
- **Verwendete Größen:** 14 · 16 · 18 · 20 · 24

### 9.4 Globale Partials (vom Server per SSI)

#### global-nav · site-footer `/partials/*.html (Server)`

- **Einbindung:** Seit PR #112 per SSI `<!--#include virtual="/partials/…" -->` (`index.html:189-194,253-254`), bei `?lang=en` die `.en.html`-Fassung; das Build-Plugin `injectPartials` und die Repo-Kopien sind entfernt. Ohne SSI (Vite-Dev, Installation ohne SSI) lädt `loadGlobalNav()` nur die Navigation nach (`globalNav.ts:28-53 · main.ts:14-17`); der Footer fehlt dann. Cookie-Banner und Consent Mode seit PR #87 entfernt
- **Angleichung durch die App:** Hintergründe transparent, Text `--ds-text`, Links `--ds-link` / hover `--ds-accent`, Dropdowns `surface-1`, Toggle-Icons über `filter`; alles `!important`, Cookie-Ausnahmen inzwischen ohne Ziel (`style.css:127-175,196-235`); Redesign: `--nav-*`-Variablen auf Tokens, Hover heading-accent, Fokus-Outline; die Sprachtasten stylt seit PR #116 nur noch das Home-Partial (`kodini-buttons-gold.css:231`) (`kodini-header.css:8-78,143-146`)
- **Im Partial selbst:** (Stand der letzten Repo-Kopie, nicht mehr prüfbar) eigene `--nav-*`-Variablen und Indigo-Akzent dunkel (in der App überschrieben), eigene Schriftstacks, Radien und Schatten (Abschnitt 2.4, 5)

## 10 Hartkodierte & inkonsistente Werte

Sortiert nach Schwere. „Warnung“ heißt: Wartungsrisiko oder sichtbare Abweichung von den Regeln des Systems. „Hinweis“ heißt: kosmetisch oder leicht zu beheben. Kritische Befunde aus v1 sind alle erledigt.

#### **Warnung** 10.1 Partials mit fremder Palette, per `!important` überstimmt

Die zwei verbliebenen Partials kommen seit PR #112 per SSI vom Server und liegen nicht mehr im Repo; in der letzten Repo-Kopie hatten sie eine eigene Palette (Indigo `#6366f1`, `partials/nav.html:45,60`; Footer `#16161c`, `footer.html:14`, beide bis `9f8a110`); der Cookie-Banner ist mit PR #87 weg. Die App neutralisiert sie mit 30 Zeilen `!important`-Selektoren (`style.css:127-175,196-235`) und bindet seit Etappe 2 die `--nav-*`-Variablen der Navigation an Tokens (`kodini-header.css:8-19`), was sauberer ist als Selektor-Overrides, aber weiter `!important` braucht. Fragil bleibt es: Jede Änderung der Live-Navigation auf dem Server kann Farben durchlassen, und der Footer behält seine eigene Palette. Nicht im Repo lösbar und jetzt auch nicht mehr im Repo prüfbar; die Partials müssten selbst `--ds-*` lesen (die Light-Spiegelung auf `:root[data-theme='light']` ist dafür bereits vorbereitet, `tokens-v2.css:142`).

#### **Warnung** 10.2 Dokumentfarben: Editor, Export und Druck weichen ab

- Link: Editor `var(--ds-link)` (`style.css:399`) vs HTML-Export `#1d4ed8` (`exportHtml.ts:117`)
- Zitat-Streifen: Editor `var(--ds-border-strong)` (`style.css:384`) vs Export `rgba(161,161,170,.6)`, das alte Tailwind-zinc-400 (`exportHtml.ts:107`); Export hat zudem `margin 0.2em 0` (`exportHtml.ts:104`) statt 0 (`style.css:381`), was das Grundlinienraster verschiebt
- Standard-Text: Export/PDF `#111827` (`pageRenderOptions.ts:49 · useRichText.ts:311`) vs Druck `#000` (`style.css:302`) vs Store-Kommentar `#1f2937` (`stores/editor.ts:54`)
- Marker `#fde68a` / `#111827` doppelt gepflegt (`style.css:393-394 · exportHtml.ts:111-112`), laut Kommentar bewusst (`style.css:389-391`)

#### **Warnung** 10.3 Zwei lokale Klassen doppelt definiert

- `.tb-btn` in `EditorToolbar.vue:598-600` und `TransformMenu.vue:55-57` (Kopie ohne `disabled`-Zustand)
- `.menu-item` in `EditorToolbar.vue:604-606` (hover `surface-2`) und `TransformMenu.vue:58-60` (ohne Hover; im Template `hover:bg-accent-soft hover:text-accent`, `:44`). Zwei Menüs, zwei Hover-Optiken.
- Von den fünf Button-Definitionen aus v1 sind drei durch `UiButton` ersetzt (`.fr-btn`, `.pv-btn`, Primär-Button).

#### **Warnung** 10.4 Kontrollhöhen in den Leisten uneinheitlich

Die Tokens kennen 28 / 36 / 40 px. In den Leisten stehen `h-7` = 28 (`.seg-btn`, `.fb-select`, `.stepper`, `.fr-input`, `FormatBar.vue:712,719 · NumberStepper.vue:48 · FindReplace.vue:113`) neben `.tb-btn` ohne feste Höhe (`py-1.5 text-sm` ≈ 31–32 px, `EditorToolbar.vue:599`) und Tabs `py-2 text-sm` (`DocumentTabs.vue:56`). `UiButton size="sm"` (28) und `UiIconButton size="sm"` (28) sitzen daneben in FindReplace und der Zoom-Pill; UiTextField ist 40. Die Touch-Regel vergrößert nur die alten Klassen, nicht die Ui-Bausteine (`style.css:518-528`), und listet mit `.fr-btn` eine Klasse, die es nicht mehr gibt (`style.css:521`). Neu: `kodini-controls.css:57-60` hebt `.fr-input` auf `min-height: var(--ds-control-md)` = 36, während die Nachbarn bei 28 bleiben (vierte Höhe in den Leisten).

#### **Warnung** 10.5 Breakpoints: Token und CSS passen nicht zusammen

Token: 480 / 768 / 1024 (`tokens-v2.json:474-480`). CSS: 640 (`style.css:490 · landing.css:685`), 768, 1024, 480 plus Tailwind `sm/md` (640/768). Der Wert 640 hat kein Token; `breakpointsV2` wird außerhalb der Token-Dateien nirgends importiert. Gegenüber v1 (sechs Werte) ist die Streuung kleiner geworden: 600 und 1100 sind weg.

#### **Warnung** 10.6 Mono-Schrift aus den Tokens wird nicht geladen

`--ds-font-mono` beginnt mit `'JetBrains Mono'` (`tokens-v2.css:50`), aber es gibt weder `@font-face` noch einen Link dafür. Shortcut-Keys (`features.css:475`) und Code in der Markdown-Vorschau (`MarkdownPreview.vue:128`) fallen still auf `ui-monospace` zurück. Entweder laden oder den Token-Stack in der Quelle (Playlist Generator) anpassen.

#### **Warnung** 10.7 Supreme 600 wird synthetisiert

Geladen sind 400 / 500 / 700 (`style.css:37-58`); `--ds-weight-semibold` = 600 ist das Gewicht für Primär-Buttons, Dialog-/Panel-Titel, Badges, kbd und alle Landing-Titel (`UiButton.vue:95 · UiDialog.vue:150 · landing.css:161,304`). Der Browser interpoliert es laut Kommentar aus 500/700 (`style.css:35-36`); tatsächlich wählt er den nächsten geladenen Schnitt (500 oder 700), echte Interpolation gibt es nur bei variablen Fonts **[Annahme]**. Der Test prüft nur 400/500/700 (`designTokens.spec.ts:112-118`).

#### **Warnung** 10.15 Zweite Variablenschicht `--kt-*` neben den Tokens

Die Redesign-Schicht führt 11 Variablen in `src/styles/kodini-layout.css:2-25` ein (v4: 16, v3: 6): `--kt-layout-*` (glow, desk, heading-accent + drei Maße) und fünf `--kt-landing-*`; der Dunkelgold-Verlauf `--kt-gold-*` ist seit PR #115 weg (Hellgold: Befund 10.19). Neun eigene Farbwerte (`#12364b` / `#dbeef4`, `#0c1628` / `#e1e8ee`, `#80551c`, `#48a0d8` / `#0058a0`, `#69d7e9` / `#086a80`) plus vier `rgb()`-Lichter stehen nicht in `tokens-v2.css`, `tokens-v2.json` oder `tailwind.config.js`, haben keine `.light-theme`-Spiegelung und keinen Wächter-Test. `--kt-landing-bg` und dunkel auch `--kt-layout-heading-accent` sind Kopien von `--ds-surface-0` bzw. `--ds-accent`. Mit Logo-Blau und Cyan hat die Landing eine dritte Farbfamilie neben Gold und Navy. Hell ist der Desk `#e1e8ee` weiter bläulich auf der beigen Oberfläche `#f6f5f1`. Empfehlung: Landing- und Layout-Farben (wie die Hellgold-Werte, 10.19) als Tokens in `tokens-v2.css` (und in der Quelle Collage Maker) aufnehmen, die drei Maße nach `--ds-space-*` / `--ds-container` überführen; `EditorArea.vue:475` dann ohne Fallback.

#### **Warnung** 10.16 Verläufe, `color-mix()` und Hover-Skalierung gegen die Regeln

Die READMEs verbieten Gradients, Glow und Größenänderung bei Hover (`design-system/README.md:48-50 · ui/README.md:55-56`). Die Redesign-Schicht hat inzwischen 16 Verläufe (v4: 15, v3: 4) und vier `color-mix(in srgb, …)` ohne Fallback (v3: 1), aufgelistet in Abschnitt 6 (`kodini-layout.css:29,40-41,60,172,186,190,195 · kodini-controls.css:9,13,65,81-82 · kodini-document.css:57,86 · kodini-header.css:4-5 · kodini-buttons-gold.css:21-38,63-80`), dazu `transform: scale(1.15)` am Zoom-Knopf (`style.css:455-457`). Der Wächter `tests/designTokens.spec.ts:60-64` prüft nur Tailwind-Klassen in SFCs und sieht `src/styles/` nicht; er läuft grün. Das Redesign ist offensichtlich gewollt: die READMEs sollten die neue Linie (Verläufe erlaubt, wo?) festhalten, oder der Test sollte `src/styles/` auf `linear-gradient | radial-gradient | color-mix | scale(` prüfen.

#### **Warnung** 10.19 Hellgold als drittes Variablen-Set, Primär-Buttons von außen überstimmt

Seit PR #115 setzt `src/styles/kodini-buttons-gold.css` alle gefüllten Buttons auf Hellgold. Gut gelöst: ein Ort, beide Themes inklusive `.light-theme`, Zustände für Disabled, Touch, `forced-colors` und `prefers-reduced-motion`, eigener Kontrasttest (`tests/buttonsGold.spec.ts:55-79`, ≥ 6,8:1). Offen bleibt: (1) `--btn-gold-*` ist nach `--ds-*` und `--kt-*` das dritte Namensschema, mit rund 20 neuen Hex-Werten außerhalb von `tokens-v2.css`, `tokens-v2.json` und Tailwind (`kodini-buttons-gold.css:12-49,54-96`) **[Annahme]**; `--ds-accent` / `--ds-on-accent` und `tests/buttonContrast.spec.ts:18-45` beschreiben die sichtbaren Primär-Buttons nicht mehr. (2) `UiButton` und `UiIconButton` primary werden über `#app`- und `#modal-portal`-Selektoren von außen umgefärbt (`kodini-buttons-gold.css:99-120`); die Bausteine selbst zeigen weiter `accent / on-accent` (`UiButton.vue:92-127`), eine Primäraktion außerhalb dieser Container bliebe alt. (3) Hell steht weiße Schrift auf hellem Gold und ist nur über eine achtfache `text-shadow`-Kontur lesbar, Icons über `drop-shadow` (`kodini-buttons-gold.css:83-89`); ohne die Kontur wäre der Kontrast zu gering **[Annahme]**. (4) Weiterhin Verläufe und eine Goldfläche pro Button statt „eine pro Ansicht“ (Befund 10.16). Empfehlung: Hellgold-Stopps, Schrift und Rahmen als `--ds-*`-Tokens übernehmen (und in der Quelle Collage Maker), die Primär-Variante direkt in `UiButton` / `UiIconButton` umstellen und die READMEs an die neue Linie anpassen.

#### **Erledigt** 10.18 Gold-Buttons mit weißer Schrift außerhalb von `--ds-accent` / `--ds-on-accent`

Der Dunkelgold-Verlauf `--kt-gold-*` mit weißer Schrift (4,58:1 auf `#9c6c26`, ungetestet) und die doppelte ID für die aktive Sprachwahl sind mit PR #115 und #116 entfernt; ein Test sichert, dass `--kt-gold`, `#9c6c26` und `#4a2f0a` nicht zurückkommen (`tests/buttonsGold.spec.ts:81-88`). Der Kern des Befunds, Primär-Buttons außerhalb von `--ds-accent`, lebt in 10.19 weiter.

#### **Erledigt** 10.8 `docs/DESIGN-SYSTEM.md` beschrieb den alten Stand

Die mit PR #72 eingecheckte Markdown-Fassung (Commit `f09f3b3`, „drei Stilwelten“, `zinc`-Token) wurde von PR #73 überholt. Seit PR #74 (gemergt 2026-10-16, Commit `02b6e2d`) entspricht `docs/DESIGN-SYSTEM.md:1-12` dieser Version 2. Offen bleibt nur, dass die Markdown-Datei bei jeder neuen Artifact-Version manuell nachgezogen werden muss.

#### **Hinweis** 10.9 Literale außerhalb der Token

- Schatten `0 1px 3px rgb(0 0 0/.3)` ×3 und `0 1px 2px rgb(0 0 0/.35)` an Bild-Griff und -Knöpfen (`EditorArea.vue:362,381,397,417`); `#fff` auf dem Löschknopf (`:378`) statt `white`/`on-accent`
- Dialog-Backdrop `rgba(0,0,0,.5)` (`UiDialog.vue:113`), identisch in der Quelle (Collage Maker)
- Neun Farbwerte und vier `rgb()`-Lichter der Redesign-Variablen (`kodini-layout.css:3-24`, Befund 10.15; Hellgold-Werte Befund 10.19); weißes Blatt `#fff` / `#202e41` / `#475870` / `#0f5aa8` (`:198-212`); Blattschatten `rgb(0 0 0 / 18%)` (`kodini-document.css:10`)
- Letterspacing `.04 / .05 / .08em` ohne Token (`landing.css:511 · features.css:32,89,187`); Token kennt nur `tracking-tight`

#### **Hinweis** 10.10 Magische Zahlen

- Layout: Hero `calc(100vh − 130px)` (`landing.css:109`), `scroll-margin-top 80px` (`:263`), TOC `top 90px` (`features.css:173`), FAQ `max-height 300px` (`landing.css:389`), `FOCUS_BAR_INSET = 84` (`EditorView.vue:126`), Menü-Mindesthöhe 160 (`useAnchoredMenu.ts:32`)
- Größen ohne Token: Schrittnummer-Box 56 (`landing.css:289`), UiEmptyState-Icon 40 (`UiEmptyState.vue:35`), UiKbd 24×22 (`UiKbd.vue:24-25`), Panel-Zähler 20 (`UiPanel.vue:67`), Dialog 440 / 720 (`UiDialog.vue:117,133`), Toast 400 (`UiToast.vue:104`), Container 800 / 700 / 600 / 550 / 540 / 500 / 400 / 320 (Abschnitt 4.4)

#### **Hinweis** 10.11 Ebenen gemischt aus Token und Tailwind-Standard

Dropdowns und Toasts nutzen `z-dialog` / `z-toast`; Drop-Overlay `z-50` und die Pills `z-40` (`EditorView.vue:507,535,560`) sowie die Landing-Navigation `z-index: 50` (`landing.css:36`) stammen aus der Tailwind-Standardskala. `--ds-z-topbar` (500) und `--ds-z-player` (900) sind ungenutzt. Der Shortcut-Dialog liegt jetzt durch `#modal-portal` korrekt über der globalen Navigation (v1-Befund erledigt).

#### **Hinweis** 10.12 Kopien von Token-Werten und ungenutzte Token

- `theme-color` (`index.html:20-21`) und Prerender-Farben (`index.html:141-146`) wiederholen `surface-0` / `text` als Literal; kein Test sichert die Gleichheit
- Der Light-Block steht zweimal vollständig (`tokens-v2.css:115-168`), laut Kommentar bewusst für Partials (`:8-10`); jede Änderung muss an zwei Stellen erfolgen (und in der Quelle)
- Playlist-Generator-Erbe ohne Verwendung: `--ds-topbar-height`, `--ds-player-height`, `--ds-z-player` (`tokens-v2.css:95-96,108`)

#### **Hinweis** 10.13 Tailwind-Arbitrary-Values und doppelte Popover-Breite

`min-w-[10rem]` (`FormatBar.vue:205`), `min-w-[3.25rem]` (`EditorView.vue:580`), `w-[min(22rem,calc(100vw-2rem))]`, `bottom-[5.5rem]` (`ToastHost.vue:24`). Link-Popover: `useAnchoredMenu(280)` (`FormatBar.vue:146`) vs `w-72` = 288px (`:672`); Speichern und Teilen 192/`w-48` sowie Werkzeuge 256/`w-64` stimmen überein. `tokens-v2.ts` (`themeColorsV2`, `breakpointsV2`, `controlSizesV2`) wird nur vom Kontrast-Test genutzt.

#### **Hinweis** 10.14 Zwei Ui-Bausteine ohne Verwendung

`UiPanel` und `UiEmptyState` werden im Texteditor nicht importiert; seit PR #105 nutzt `AiPanel` `UiSegmentedControl` und `UiSelect` (`AiPanel.vue:12`), seit PR #80 `SaveDialog` `UiTextField` und `UiCallout` **[Annahme]** aus Import-Suche über `src/`. Die Formatleiste behält `.seg-btn` und `.fb-select` (bewusst, wegen `aria-pressed`, Anker-Refs und `@mousedown.prevent`, `ui/README.md:48-50`); die Link-Eingaben könnten `UiTextField` nutzen (`FormatBar.vue:686 · EditorArea.vue:146`).

#### **Hinweis** 10.17 Tote Cookie-Regeln und doppelte Klassen-Haken

Der Cookie-Banner ist entfernt (PR #87), aber `style.css:186-195` (`z-index: 10000`) und die `:not([class*='cookie'])`-Ausnahmen in `style.css:128-135,200-219` zielen weiter auf ihn; sie können weg. Die Haken `kodini-*` stehen zusätzlich zu den Tailwind-Klassen in denselben Templates (z. B. `DocumentTabs.vue:50,59 · EditorToolbar.vue:330,356,406 · FormatBar.vue:199,675 · PagePreview.vue:159,171`) und überstimmen sie teils (Radius, Hintergrund, Rahmenfarbe); eine Regel pro Eigenschaft wäre wartbarer. `tests/noTracking.spec.ts` sichert nur, dass kein Tracking-Skript zurückkommt, nicht die Stilregeln.

## 11 Methodik & Quellen

- Stand `origin/main` = `0a9208b` (2026-10-06 18:03 +0200). Verglichen mit v1 (`f09f3b3`) per `git diff --stat`: 63 Dateien.
- Version 3: Stand `origin/main` = `33e97d0` (2026-11-23). Verglichen mit v2.3 (`aec1eb8`) per `git diff --stat`: 36 Dateien, +1089/−787 Zeilen. Zeilenangaben per Hunk-Zuordnung aus `git diff -U0` nachgezogen und stichprobenartig gegen die Quellen geprüft. Neu gelesen: `src/styles/kodini-*.css` vollständig, `PrintRoot.vue`, `main.ts`, die Range-Regeln in `style.css` und die Diffs aller geänderten SFCs. Wächter-Tests auf `33e97d0`: 40/40 grün.
- Version 4: Stand `origin/main` = `9f8a110` (2026-11-30). Verglichen mit v3 (`33e97d0`) per `git diff --stat` der Stil- und Komponenten-Dateien: 12 Dateien, +927/−131 Zeilen. Zeilenangaben der 19 geänderten Quelldateien per Hunk-Zuordnung aus `git diff -U0` nachgezogen; `src/styles/kodini-*.css`, Abschnitt 2.5, die Landing-Einträge und 10.14–10.18 neu erhoben. Neu gelesen: `AiPanel.vue`, die Diffs von `EditorToolbar.vue`, `EditorView.vue`, `EditorArea.vue`, `DocumentTabs.vue`, `ToastHost.vue`, `LandingView.vue`. Wächter-Tests auf `9f8a110`: 40/40 grün. Kontrast Weiß auf `#9c6c26` nach WCAG-Formel berechnet.
- Gelesen: `src/design-system/*` (README, tokens-v2.css/ts, JSON-Ausschnitte), `tailwind.config.js`, `src/style.css`, `index.html`, `src/styles/landing.css`, `features.css`, alle 11 Ui-Bausteine, alle SFCs unter `src/components` und `src/views` (Templates per Klassen-Grep, Style-Blöcke vollständig), `useTheme.ts`, `useDocumentTheme.ts` (bis v3), `useAnchoredMenu.ts`, `App.vue`, `main.ts`, `eslint.config.js`, `tests/designTokens.spec.ts`, `tests/buttonContrast.spec.ts`, `exportHtml.ts:90-120`, `partials/*.html` (nur Palette-Zeilen, unverändert seit v1).
- Zählungen (Token, Hex, rgba, Imports) per `grep` über `src/` und `index.html` ohne `src/design-system/` und Tests; als **[Annahme]** markiert.
- Tests `designTokens`, `buttonContrast`, `tokens-v2` auf `0a9208b` ausgeführt: 40/40 grün.
- Nicht im Browser gerendert; Aussagen zur Schriftsynthese (10.7) und zur Nutzung der Ui-Bausteine (10.14) sind aus dem Code abgeleitet.
- Partials sind seit PR #112 nicht mehr im Repo; Angaben dazu stammen aus der Kopie bis `9f8a110` und können von der Live-Version abweichen (`index.html:183-188`).
- Version 4.1: Stand `origin/main` = `3008010` (2026-12-07). Verglichen mit v4 (`9f8a110`) per `git diff --stat`: 20 Dateien, davon für die Doku relevant `index.html`, `EditorToolbar.vue`, `EditorView.vue`, `BlogView.vue` und die gelöschten `partials/*.html`. Zeilenangaben per Hunk-Zuordnung aus `git diff -U0` nachgezogen; die Inventar-Blöcke von EditorToolbar und EditorView gegen die Quelldatei neu geprüft.
- Version 5: Stand `origin/main` = `3a573d6` (2026-12-21). Verglichen mit v4.1 (`3008010`): neu gelesen `src/styles/kodini-buttons-gold.css` (vollständig), `tests/buttonsGold.spec.ts` und die Diffs von `kodini-*.css`, `style.css`, `index.html`, `landing.css`, `features.css`, `main.ts`, `LandingView.vue`, `FeaturesView.vue`, `LandingIcon.vue`, `EditorView.vue`, `PreviewView.vue`, `PrintRoot.vue`. Zeilenangaben dieser 15 Dateien skriptgestützt per Hunk-Zuordnung aus `git diff -U0` nachgezogen (Abschnitte 0 und 11 bleiben historisch) und stichprobenartig gegen die Quellen geprüft. Hex-Zählung mit demselben `git grep` auf beiden Ständen (+20) als **[Annahme]**. Tests `designTokens`, `buttonContrast`, `buttonsGold`, `tokens-v2` auf `3a573d6`: 49/49 grün.
- Version 5.1: Stand `origin/main` = `8c5ce61` (2026-12-28). Verglichen mit v5 (`3a573d6`): 4 Quelldateien, +36/−6 Zeilen; Diffs gelesen, Zeilenangaben der drei geänderten Komponenten per Hunk-Zuordnung nachgezogen und gegen die Quellen geprüft.

---

_Design-System-Extraktion · Repo KodiniTools/Text-Editor · Version 5.1 · Commit 8c5ce61 · 2026-12-28 · Neue Fassungen erscheinen unter demselben Artifact-Link. v1 (f09f3b3, 2026-10-06) beschrieb den Stand vor der Migration auf Tokens v2._

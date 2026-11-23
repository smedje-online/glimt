# Glimt – projektgrundlag og arbejdsinstruktioner

**Revision:** 23. november 2026 – opdateret efter milepæl 0.3  
**Status:** Fungerende prototype med Presenter View og Audience View-synkronisering; ingen offentlig release
**Projektnavn:** Glimt  
**Foreløbig tagline:** *Present freely.*  
**Projektform:** Personligt fritids- og læringsprojekt med mulighed for senere open source-udgivelse  
**Repository:** `glimt` i en organisation på Codeberg

> Dette dokument beskriver både projektets vedtagne principper, den aktuelt implementerede prototype og fremtidige planer. En planlagt funktion må ikke omtales som implementeret. Repositoryets kode og tests er autoritative for den konkrete adfærd.

## 1. Baggrund

Glimt udspringer af et konkret problem med Marps HTML-præsentationer: I undervisning med to skærme er nogle kontroller placeret i publikumsvinduet, mens underviseren primært arbejder i **Presenter View**. Det oprindelige ønske var en udvidelig toolbar i Presenter View.

Efter dialog med Marp-teamet blev det først overvejet at bygge en selvstændig grænseflade oven på Marp Core. Projektet udviklede sig derefter til en **uafhængig, Markdown-first præsentationsmotor**. Marp er en inspirationskilde, ikke en teknisk forudsætning. Den tidlige Marp Core-afhængighed er fjernet fra prototypen.

## 2. Vision og principper

**Glimt skal udforske, hvordan åbent, tekstbaseret indhold kan omsættes til fleksible, browserbaserede præsentationer – uden at indholdet bindes til et bestemt præsentationsværktøj eller en bestemt Markdown-renderer.**

Grundprincippet er: **Indholdet tilhører forfatteren, ikke præsentationssoftwaren.**

Glimt arbejder med *presentation as code*: Markdown til indhold og struktur, CSS til visning, TypeScript til logik og interaktion, HTML/browserteknologier til afvikling og Git til versionsstyring.

Faste designprincipper:

- **Standard Markdown først:** Dokumentet skal være meningsfuldt uden Glimt; undgå obligatoriske værktøjsspecifikke directives.
- **Adskil ansvar:** Dokumentfortolkning, HTML-rendering, presentation state, views og fremtidig distribution er forskellige lag.
- **Udskiftelige komponenter:** Brug en eksisterende Markdown-motor gennem en afgrænset adapter, ikke en egen generel Markdown-parser.
- **Enkelhed før funktionstal:** Små testbare eksperimenter; undgå unødige frameworks og abstraktioner.
- **Presenteroplevelsen er central:** To skærme, navigation og senere udvidelige kontroller er den oprindelige motivation.
- **Portabilitet og offlinefunktion:** Ingen nødvendig CDN-, cloud- eller kontotilknytning til kernefunktionerne; dette er et *mål for distributionen*, ikke endnu en verificeret egenskab ved exporterede præsentationer.
- **Personligt projekt først:** Udviklingen skal være brugbar, lærerig og sjov. Et større open source-projekt er en mulighed, ikke et krav.

## 3. Aktuel status: milepæl 0.3

### Implementeret og afprøvet

Alt fra milepæl 0.1 og 0.2 gælder fortsat. Derudover:

- **Presenter View** med to-kolonne layout (2:1-forhold), aktuelle/næste slide-forhåndsvisning, ur, speaker notes-område, fremskridtslinje med slidetæller og en persistent toolbar.
- **Audience View** med synkronisering via `BroadcastChannel` — ren slidevisning med slidetæller og understøttelse af fullscreen med auto-skjulende toolbar.
- **Presenter Toolbar** med navigation (Forrige/Næste), synlighedstoggle (øje/øje-off), Slide Overview-knap og Open Audience View-knap.
- **Slide Overview** — rullebart gitter med alle slides som 16:9-miniaturer, med per-slide synlighedstoggle, overflow-indikatorer og tastaturnavigation.
- **Presentation Mode** — lokal fullscreen-præsentation i Presenter-vinduet via `F`-tasten, uafhængig af Audience View.
- **Start Presentation dialog** — skærmligevælg via Window Management API (Chromium) eller manuel placering som fallback. Åbnes via `P`-tasten eller toolbar-knap.
- **Keyboard Shortcuts Help** — modal dialog med alle tastaturgenveje grupperet efter kategori og kontekst.
- **Slide visibility og blackout** — individuelle slides kan skjules fra Presenter View; skjulte slides udløser sort skærm i Audience View. Navigation springer over skjulte slides.
- **Overflow detection** — automatisk detektion af slideindhold, der overstiger 16:9-grænserne, med tre-tilstands resultatmodel (ingen overflow, overflow detekteret, ufuldstændig måling).
- **Audience Window Opener** — åbner og genbruger et browservindue til Audience View med popup-blockeringshåndtering.
- **Skærmopdagelse** — bruger `window.getScreenDetails()` hvor understøttet, med manuel placering som fallback.
- **Ressourceopryddning** — alle komponenter understøtter `dispose()` med idempotent opryddning af abonnementer, lyttere og DOM-elementer.
- **Tests** — **735 Vitest-enhedstests** (23 testfiler) og **57 Playwright E2E-tests** (5 testfiler).

### Kendte begrænsninger

- **Præsentationsindlæsning** — Præsentationen vælges via et hardcoded Markdown-import i `main.ts`. Generel filindlæsning er ikke implementeret.
- **Speaker notes** — Presenter View indeholder placeholder-noter i stedet for reel Markdown-noteudtrækning.
- **Sessionhåndtering** — Session-ID (`dev-session`) er hardcoded. Egentlig session-isolering er udskudt.
- **Audience vinduehåndtering** — Én lokalt styret Audience View understøttes. Flere styrede Audience Views er udskudt. Skærmduplikering er den praktiske løsning til at vise samme præsentation på flere skærme.
- **Browseradfærd** — Chromium er den primært testede browser. Firefox understøtter manuel placering. Brave kan give ufuldstændig skærminformation. Vivaldi har en kendt Fullscreen API focus-loss-begrænsning. Nye Audience-vinduer kan modtage fokus, hvilket kræver manuel fokus-skift tilbage til Presenter View.

Milepæl **0.3 betragtes som funktionelt opnået for prototypen**, ikke som en produktionsklar eller offentligt frigivet version.

## 4. Dokumentmodel og slideinddeling

`parseDocument(source, options?)` returnerer et `PresentationDocument` med `slides`. Et slide indeholder aktuelt et nulbaseret `index` og en `markdown`-streng. Modellen indeholder ikke browser-DOM eller renderet HTML.

Aktuelt TypeScript-API:

```ts
export interface DocumentOptions {
  slideBreak?: 'separator' | 'heading' | 'both'
  headingLevel?: 1 | 2 | 3 | 4 | 5 | 6
}
```

| Strategi | Aktuel adfærd |
|---|---|
| `separator` | Top-level Markdown *thematic breaks* (`---`, `***`, `___`) danner slidegrænser. **Standardstrategi.** |
| `heading` | Top-level overskrifter på valgt niveau danner slidegrænser; overskriften bevares i det nye slide. |
| `both` | Begge regler gælder; **eksperimentel** og kan senere fjernes, hvis den ikke tilfører reel værdi. |

- `headingLevel` anvendes kun ved `heading` eller `both`; **H2 er standard**, hvis niveauet udelades.
- `headingLevel` ignoreres ved `separator`, også hvis det eksplicit er angivet.
- Kun relevante top-level tokens tæller: eksempelvis må en Setext-underline, en kodeblok eller en nested konstruktion ikke fejlfortolkes som en separator.
- Ved `heading` bevares almindelige thematic breaks i slideindholdet. Ved `separator` og `both` fjernes breaks, der fungerer som slidegrænser.
- Tomme slides ignoreres; fortløbende eller sammenfaldende grænser skaber ikke tomme slides.
- Indhold før første matchende heading bliver et selvstændigt slide, hvis det ikke er tomt.
- Internt er indeks nulbaserede; UI viser slidetal fra 1.
- LF og CRLF understøttes af dokumentfortolkningen.

Eksempler:

```ts
parseDocument(markdown) // separator
parseDocument(markdown, { slideBreak: 'heading' }) // H2
parseDocument(markdown, { slideBreak: 'heading', headingLevel: 1 })
parseDocument(markdown, { slideBreak: 'both', headingLevel: 2 })
```

**Kendt begrænsning:** Kildeteksten opdeles i separate Markdown-strenge og renderes slide for slide. Dokumentomfattende sammenhænge, fx reference-links defineret på et andet slide, kan derfor gå tabt. Dokumentparseren og rendereren opretter også hver sin `markdown-it`-instans; ved senere plugins må deres syntaksregler holdes konsistente.

## 5. Aktuel arkitektur

```mermaid
flowchart TD
    A[Markdown .md] --> B[main.ts: composition root]
    B --> C[Document Layer: document.ts]
    C --> D[Slide model: Markdown per slide]
    D --> E[Renderer adapter: renderer.ts]
    E --> F[HTML slide elements]
    B --> G[PresentationRuntime: runtime.ts]
    F --> H[AudienceView: audience-view.ts]
    G -->|state changes| H
    H --> I[Browser DOM: active slide + counter]
    G -->|PresenterSync| J[Sync Layer: sync.ts]
    J --> K[BroadcastChannel Transport: transport.ts]
    K --> L[BroadcastChannel]
    L --> K2[BroadcastChannel Transport: transport.ts]
    K2 --> J2[AudienceSync: sync.ts]
    J2 --> G2[PresentationRuntime (audience)]
    B --> M[PresentationModeCoordinator]
    M --> N[PresenterView]
    N --> O[PresenterToolbar]
    N --> P[SlideOverview]
    N --> Q[KeyboardShortcutsHelp]
    M --> R[AudienceWindowOpener]
    M --> S[StartPresentationDialog]
    M --> T[OverflowChecker]
    J3[Keyboard input] --> M
```

Ansvarsfordelingen:

- **Document Layer:** Fortolker syntaktiske slidegrænser via `markdown-it`-tokens og returnerer et renderer-uafhængigt dokumentobjekt.
- **Renderer (`MarkdownItRenderer`):** Konverterer hvert slides Markdown til HTML gennem et `SlideRenderer`-interface. Rå HTML er deaktiveret i den aktuelle konfiguration.
- **Presentation Runtime:** Styrer slide state og navigation; kender hverken Markdown eller DOM. Understøtter synlighedshåndtering og blackout.
- **Audience View:** Opdaterer DOM-elementernes synlighed og sidetæller på baggrund af runtime-events. Understøtter responsiv scaling og blackout.
- **PresentationModeCoordinator:** Styrer skift mellem Presenter View og lokal Presentation Mode, håndterer tastaturgenveje, fullscreen-livscyklus og Audience Window Opener.
- **Presenter View:** To-kolonne layout med slide-forhåndsvisning, ur, speaker notes, fremskridtslinje og toolbar.
- **Presenter Toolbar:** Navigation, synlighedstoggle, Slide Overview og Open Audience View.
- **Slide Overview:** Gitter med alle slides som miniaturer med per-slide synlighed og tastaturnavigation.
- **Keyboard Shortcuts Help:** Modal dialog med alle tastaturgenveje.
- **Sync Layer (`PresenterSync`/`AudienceSync`):** Rolle-baseret synkronisering mellem Presenter og Audience via BroadcastChannel.
- **Overflow Detection:** Automatisk detektion af slideindhold, der overstiger 16:9-grænserne.
- **`main.ts`:** Indlæser Markdown, konfigurerer parse-options, samler komponenterne og initialiserer den korrekte rolle baseret på query parameter.

Runtime-lagets uafhængighed af Markdown, DOM og server bevares. Presenter View og Audience View er fuldt implementerede og synkroniserede.

## 6. Teknologistak og udviklingsmiljø

| Område | Aktuelt valg |
|---|---|
| Sprog | TypeScript |
| Dev-server og frontend-build | Vite |
| Markdown-fortolkning | `markdown-it` |
| HTML-rendering | `MarkdownItRenderer` gennem `SlideRenderer` |
| UI | Vanilla TypeScript, HTML og CSS; intet UI-framework |
| Test | Vitest (enhedstests) + Playwright (E2E-tests) |
| Pakkehåndtering | npm |
| IDE | WebStorm |
| Versionsstyring og hosting | Git og Codeberg |
| Node.js | Node 26 anvendes i det nuværende udviklingsmiljø via nvm |

Den aktuelle demo ligger under `src/demos/` og vælges i `src/main.ts` via en rå Markdown-import. Den aktuelle demo er `09-slides-HTTP-API-glimt.md` med `separator`-strategi. **Parserens standard** er `separator`.

Lokal udvikling:

```sh
npm install
npm run dev
npm test
npm run build
```

De præcise krav til Node-version følger projektets installerede Vite-version og `package.json`; ingen global installationsprocedure er etableret for Glimt.

## 7. Distribution og offline-afvikling (planlagt)

Den foretrukne retning er en CLI med to fremtidige kommandoer:

```sh
# Planlagt – fungerer ikke endnu
glimt present slides.md

# Planlagt – fungerer ikke endnu
glimt build slides.md
```

- **`glimt present`:** Starter en lokal HTTP-server på loopback, leverer præsentation og assets og åbner browseren. Audience View og Presenter View skal kunne bruge samme origin. Serveren må ikke eje runtime-tilstanden.
- **`glimt build`:** Genererer en portabel HTML-præsentation, der kan bruges offline uden installation af Glimt. En selvstændig HTML-fil foretrækkes, hvor det er praktisk; en mappe med lokale assets kan være nødvendig.
- **Ingen nødvendige eksterne tjenester:** Kerneassets skal bundtes lokalt eller indlejres. Billeder, fonte og andre afhængigheder kræver en senere assetstrategi.
- **`file://` og synkronisering:** Grundlæggende visning/navigation skal fungere. Presenter-synkronisering må ikke antages at virke eller fejle alene ud fra URL-skemaet; afprøv via faktisk handshake og giv forståelig fallback ved fejl.
- **Sikkerhed for fremtidig lokal server:** Bind til `127.0.0.1` som standard; begræns hvilke filer der kan serveres, undgå path traversal, og behandl eventuel rå HTML/JavaScript som et selvstændigt tillidsspørgsmål.

CLI, HTTP-server, export-format, packaging og synkronisering er **endnu ikke valgt eller implementeret** i konkret form.

## 8. Udviklingsplan

Milepæle er arbejdsretning, ikke løfter om releases.

| Milepæl | Fokus | Status / succeskriterium |
|---|---|---|
| **0.1** | Egen Markdown-fortolkning, rendering og runtime | **Funktionelt opnået:** Markdown → slides → HTML → navigation; tests og dokumentation |
| **0.2** | Presenter View og synkronisering | **Funktionelt opnået:** Presenter View, Audience View, BroadcastChannel-synkronisering, slide visibility, blackout, overflow detection |
| **0.3** | Presenter-toolbar, slideoversigt og fuld præsentationskontrol | **Funktionelt opnået:** Toolbar, Slide Overview, Keyboard Shortcuts Help, Presentation Mode, Start Presentation dialog med skærmligevælg, Audience fullscreen |
| **0.4** | Transitions og fragments | Eksperimenter med gradvis fremvisning |
| **0.5** | Temaer og avancerede layouts | CSS-baserede temaer og layoutmuligheder |
| **0.6** | CLI, lokal server og offline HTML | `present` og `build` med portabel afvikling |

Mulige fremtidige idéer: reel speaker note-udtrækning fra Markdown, timer, ikke-lineær navigation, interaktive slides, animationer og valgfri Marp-import. Ingen af disse er et krav til 0.3.

**Vigtigt princip:** Glimt kan bruge sit eget JavaScript til animationer uden automatisk at tillade vilkårligt JavaScript indlejret i præsentationsindholdet.

## 9. Åbne spørgsmål og teknisk gæld

### Løste spørgsmål

1. **~~Presenter-synkronisering~~** — **Løst (v0.2):** `BroadcastChannel` giver stabil synkronisering på localhost. Presenter ejer state; Audience er read-only. Session-isolering via `sessionId`.
2. **~~Presenter View~~** — **Løst (v0.2–0.3):** Fuldt implementeret med toolbar, Slide Overview, Keyboard Shortcuts Help, og Presentation Mode.
3. **~~Slide Overview~~** — **Løst (v0.3B):** Implementeret med per-slide synlighed og tastaturnavigation.
4. **~~Overflow detection~~** — **Løst (v0.2.6–0.2.9):** Tre-tilstands model med incomplete-result understøttelse.

### Åbne spørgsmål

1. **Speaker notes:** Hvordan repræsenteres noter uden at gøre standard Markdown afhængig af Glimt-specifikke directives?
2. **Konfiguration:** Hvor og hvordan gemmes slideinddeling, tema og fremtidige præsentationsindstillinger eksternt? TypeScript-options findes; filformatet er uafklaret.
3. **`both`:** Er den kombinerede strategi faktisk nyttig, eller gør den authoring mere uforudsigelig?
4. **Markdown-kontekst:** Hvordan håndteres reference-definitioner og andre dokumentomfattende konstruktioner på tværs af slides?
5. **Parser/renderer-konsistens:** Hvordan undgår vi, at de to `markdown-it`-instanser får forskellige plugins/regler?
6. **Layout:** Aktuelt enkelt 16:9-layout; automatisk tilpasning af overfyldte slides, responsive formater og tilgængelighed kræver særskilt afprøvning.
7. **Offline assets og distribution:** Hvornår vælges enkeltstående HTML frem for lokale asset-mapper, og hvordan pakkes indholdet sikkert?
8. **Sikkerhed:** Hvordan skal rå HTML og senere interaktivt brugerindhold håndteres?
9. **Open source:** Licens, publicering, pakkeidentitet og bidragsmodel er endnu ikke endeligt fastlagt.
10. **Dynamisk session-ID:** Erstatning af hardcoded `DEV_SESSION_ID` med UUID til produktionsklarhed.
11. **Filindlæsning:** Den primære workflow er CLI-first (`glimt present slides.md`). En grafisk filvælger er en mulig fremtidig mulighed, ikke et forpligtet krav.

### Teknisk gæld

- **Slide Overview styling:** `SlideOverview` vedligeholder egne slide-styling-regler (`.so-thumbnail-content`), der duplikerer dele af de delte slide-stile (`.glimt-slide` og `.pv-slide-content`). Fremtidig temaarbejde bør konsolidere disse til én kilde for sandhed.
- **`window.opener` nullificering:** Udskudt indtil kompatibilitetsanalyse af managed-window livscyklus.

## 10. Dokumentation og Git-workflow

Repositoryet er **source of truth**. ChatGPT-projektet bruges til diskussion, design og review; ændringer her synkroniseres ikke automatisk til Git.

Dokumentation i repositoryet:

```text
README.md                       Kort projektintroduktion og Quick Start
docs/project-foundation.md      Vision, beslutninger, status og roadmap
docs/getting-started.md         Lokal udvikling og demo-workflow
docs/markdown.md                Slideinddelingsstrategier og Markdown-semantik
docs/architecture.md            Nuværende komponenter og ansvar
```

Ved en væsentlig ændring opdateres relevant dokumentation i samme Git-arbejdsgang som koden. Dokumentér aktuel funktionalitet konkret, og adskil altid denne fra planer. En formel ADR-proces er ikke nødvendig endnu.

## 11. Arbejdsinstruktioner til ChatGPT og Junie

- Brug dette projektgrundlag sammen med **den aktuelle repository-kode og tests**. Ved modstrid om faktisk implementering skal koden undersøges; dokumentationen opdateres derefter.
- Kommunikér med brugeren på dansk; kode, API-navne, tests og offentlig dokumentation kan være på engelsk.
- ChatGPT fungerer primært som teknisk sparringspartner, reviewer og arkitekturpartner; Junie kan implementere velafgrænsede opgaver i WebStorm.
- Fastlæg adfærd, kontrakter og acceptkriterier **før** større implementeringsopgaver. Test ønsket adfærd, ikke blot eksisterende kode.
- Bevar Markdown-first-princippet og den tekniske uafhængighed af Marp.
- Arbejd i små trin og undgå spekulative abstraktioner. Giv begrundelser for tradeoffs og gør begrænsninger tydelige.
- Hold renderer, Document Layer, runtime, views og fremtidig server/build adskilt.
- Beskriv ikke planlagte funktioner som eksisterende.
- Sørg for automatiserede tests og build-kontrol ved ændringer i kernefunktionalitet.
- Opdatér dokumentation og Git, når en beslutning implementeres; antag aldrig, at chatindhold automatisk er en repository-ændring.
- Prioritér åbne standarder, offline-portabilitet og minimal ekstern afhængighed, uden at overdrive hvad prototypen allerede kan.

## 12. Næste handling

1. **v0.3 merge** — Når dokumentation og metadata er godkendt, kan feature-branchen merges til `main`.
2. **v0.4 — Transitions og fragments** — Eksperimenter med gradvis fremvisning af slideindhold.
3. **v0.5 — Temaer og avancerede layouts** — CSS-baserede temaer og konsolidering af slide-styling til én kilde for sandhed.
4. **v0.6 — CLI, lokal server og offline HTML** — Implementer `glimt present` og `glimt build` med portabel afvikling.

---

*Glimt – Present freely.*

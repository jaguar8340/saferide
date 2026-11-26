# Fahrschule Safe Ride – Product Requirements Document

## Original Problem Statement
> "Bau mir eine Website für die Fahrschule safe ride. https://www.fahrschule-saferide.ch/. Sie soll stylisch und modern sein und Kunden ansprechen. Bearbeitbar sollte sie via CMS sein das im Hintergrund läuft"

## User Choices
- Eingebautes CMS, **Wix-Stil**: Klick auf Text/Bild → direkt bearbeiten/ersetzen → sofort live
- Sprachen: Deutsch + Englisch
- Funktionen: Kontaktformular, Bildergalerie, Bewertungen
- Design: jung, modern, bold & dynamisch (kräftige Farben, grosse Typografie, viel Bewegung) – kein Black-Theme
- Kein Kundenlogin
- Echtes Datei-Upload für Galerie
- **Neue Unterseiten**: Ablauf zum Führerschein + VKU-Unterricht (Inhalte wie Referenzseite)
- **9 SEO-Landingpages** unter `/fahrschule-<slug>` (Einsiedeln, Siebnen, Lachen, Wädenswil, Horgen, Altendorf, Chur, Lenzerheide, Rapperswil) – nicht im Hauptmenü, aber im Admin findbar

## Architecture
- FastAPI + MongoDB backend, React 19 + Tailwind + Shadcn UI frontend
- Auth: Custom JWT bcrypt (Playbook via integration_playbook_expert_v2)
- File Storage: Emergent Object Storage
- Design: Cream-Theme (#fbf9f6) + Coral-Accent (#ff5a36), Display-Font + Serif-Italic-Highlights

## User Personas
- **Fahrschüler:in (17–30)** – browst Angebot/Preise/Bewertungen, sendet Kontaktanfrage, kommt per Google-Suche auf eine Standortseite (`/fahrschule-einsiedeln`)
- **Nadine Stäubli (Admin)** – meldet sich an, bearbeitet ALLES direkt auf der Live-Seite, inkl. der 9 Standort-Landingpages über `/admin → Seiten & Standorte`

## What's Implemented (2026-02 / Updated 2026-06)
- **Backend (`/app/backend/server.py`, `default_pages.py`)**
  - JWT-Auth, MongoDB-Collections: `users`, `site_content`, `testimonials`, `gallery`, `contact_submissions`, `locations` (UNIQUE INDEX slug), `files`
  - Public Routes: `/api/content`, `/api/testimonials`, `/api/gallery`, `/api/contact`, `/api/locations`, `/api/locations/{slug}`, `/api/sitemap.xml`
  - Admin Routes: Auth, Content (PUT + PATCH dot-notation), Testimonials/Gallery CRUD, Submissions, `/api/upload` (Bild + Video mp4/mov/webm, 60 MB), Locations POST/PATCH/DELETE
  - **Idempotente Seed-Migration** für Locations: fügt neue Felder hinzu, hebt FAQs auf 15, ergänzt `description_de/en` auf existierenden `exam_routes` ohne Admin-Edits zu zerstören
  - **One-time Unsplash→Pexels Migration** für `hero_image_url` (preserves /api/files/ Admin-Uploads) ← NEU 2026-06
  - Default-Seed: Content + Testimonials + Gallery + Ablauf/VKU + 11 Standorte + Impressum (5 Sektionen) + Datenschutz (6 Sektionen) + **`logo_url`** ← NEU 2026-06
- **Frontend (`/app/frontend/src/`)**
  - **`BrandLogo`** Komponente – Safe Ride Chrome-Logo (Customer-Asset) auf Navy-Hintergrund, Header (eingebettet in Navy-Badge auf Cream-BG) und Footer (direkt auf Navy-BG). Admin kann Logo via Upload-Button global ersetzen ← NEU 2026-06
  - **Footer komplett neu**: 4-Spalten-Grid mit Logo + Tagline + Social, Kontakt-Spalte, **11 Standort-Links** (`footer-location-{slug}`), Bottom-Bar mit Impressum/Datenschutz/Admin ← NEU 2026-06
  - `/` Homepage mit Hash-Scroll-Effekt; dynamisches `document.title` pro Route
  - `/ablauf` + `/ablauf-zum-fuehrerschein` (canonical → lange URL) ← Canonical NEU 2026-06
  - `/vku` + `/vku-unterricht` (canonical → lange URL) ← Canonical NEU 2026-06
  - `/impressum`, `/datenschutz` – editierbare Rechtsseiten via gemeinsame `LegalPage.jsx`
  - `/fahrschule-<slug>` – 11 SEO-Landingpages (10 Sub-Komponenten in `/components/location/`):
    - Hero, Why-Ideal, NadineIntroCard (GLOBAL), Routes, Treffpunkt+Map, WhySafeRide, Preise, Gallery, GoogleReviews, FAQ-Accordion, CTA
    - **OtherLocationsSection: jede Karte hat Inline-Upload-Button im Edit-Modus** → Admin kann alle 11 Standortbilder von einer Seite aus austauschen, PATCHes `/api/locations/{slug}` ← NEU 2026-06
  - Google-Reviews-Integration auf Startseite
  - **`CanonicalLink`** Komponente für SEO Canonical Tags ← NEU 2026-06
- **SEO**
  - `/api/sitemap.xml` mit 16 URLs (homepage, ablauf-zum-fuehrerschein, vku-unterricht, impressum, datenschutz, 11 Locations)
  - Canonical Tags auf Ablauf/VKU verweisen auf die SEO-freundlichen langen URLs
  - Dynamic `document.title`, SEO-Title/Description per Standort
- **Pages-Inventar (Home)**
  - `Hero` → `Marquee` → `About` → **`WhySafeRide` (6 Pillars, ~800 Wörter)** → `Services` → `Fleet` → `Pricing` → `Gallery` → `Testimonials` → **`HomeFaq` (8 Accordion-FAQs)** → `Contact` ← NEU 2026-06
- **Blog (Variant B)**: `/blog` Liste mit Kategorie/Tag-Filter (URL-deeplinkable), Featured-Post + Grid; `/blog/{slug}` Detail mit inline-editierbarem Titel/Excerpt/Body/Kategorien/Tags/Author-Bio + Reading-Time + Publish-/Scheduled-Date-Pickers + Status (Draft/Geplant/Veröffentlicht). Auto-Publish wenn `status='scheduled' + scheduled_publish_at<=now` ← NEU 2026-06
- **Buchung**: `/buchung` mit 4 Paketen (Probelektion, 5er, 10er, VKU) als Auswahl-Cards; Booking-Form (Name, E-Mail, Tel, Wunschdatum/-zeit, Standort, Nachricht) speichert pending Booking auf Backend mit Package-Snapshot ← NEU 2026-06

## Tested (2026-06)
- iteration_13: Backend 11/11 (100%) + Frontend 98% (TopContactBar, Diplome-Lightbox, /partner CRUD inline-edit, Admin-Dashboard 5 neue Tabs)
- iteration_12: Backend 9/9 + Frontend 100% (Kantonswappen, Buchung inline-edit, Galerie uniform, Diplome-Modal)
- iteration_11: Backend 19/20 + Frontend 100% (Why-Section, Home-FAQ, Blog, Buchung)
- iteration_10: Backend 15/15 + Frontend 100% (BrandLogo, Footer 11-Links, OtherLocations upload)
- iteration_9: Backend 13/13 + Frontend 9/9 (Legal Pages, Route Aliases, Sitemap)
- iteration_8: Backend 21/21 + Frontend 100% (LocationPage refactor, Nadine global)

## NEU 2026-06 (Iteration 13)
- **TopContactBar**: Sticky Navy-Bar OBEN AUF JEDER SEITE mit Telefon-Nummer (One-Tap-Anruf via `tel:`-Link), Öffnungszeiten und Standorte-Übersicht. Bleibt sichtbar beim Scrollen
- **Diplome-Lightbox**: Klick auf Diplom-Bild öffnet Vollbild-Overlay mit Prev/Next-Pfeilen, Tastatur-Navigation (Esc/Arrows), Counter
- **`/partner` Seite**: 6 Default-Partner (DRIVESWISS, asa, Samariter Lachen, Audi Zentrum, SFV, SGS) als Cards. Vollständig inline-editierbar (Name, Kategorie, Beschreibung, Website-URL, Logo-Upload). Admin-Button „+ Neuer Partner". Header-Link „Partner" + Sitemap-Eintrag
- **Admin-Dashboard 5 neue Tabs**: Blog, Buchungen, Pakete, Diplome, Partner
  - Blog: Liste mit Status-Select (Draft/Geplant/Veröffentlicht), Öffnen-Button, Löschen
  - Buchungen: Split-View mit Liste links + Detail-Panel rechts; Status-Workflow (Offen/Bestätigt/Storniert), Telefon/E-Mail tappable, Paket-Snapshot
  - Pakete: Liste mit Aktiv/Inaktiv-Toggle + Löschen (Edit verweist auf /buchung Inline-Editor)
  - Diplome: Grid-Übersicht mit Löschen (Upload verweist auf About-Bereich Modal)
  - Partner: Liste mit Logo, Kategorie, Name, Website (Edit verweist auf /partner Inline-Editor)
  - Fixed: +Paket onClick refactored to named `handleAddPackage()` with explicit error logging (POST /api/packages now fires reliably; manual verification 2026-06)
  - Improved: CantonWappen now detects MULTIPLE canton codes in one label ("Kanton ZH / SZ" → renders BOTH ZH + SZ shields)
- iteration_11: Backend 19/20 + Frontend 100% (Why, FAQ, Blog, Buchung)
- iteration_10: Backend 15/15 + Frontend 100% (BrandLogo, Footer-11-Links, Inline-Upload, Pexels-Migration, Canonical)
- iteration_9: Backend 13/13 + Frontend 9/9 (Legal Pages, Route Aliases, Sitemap)
- iteration_8: Backend 21/21 + Frontend 100% (LocationPage refactor, Nadine global)

## NEU 2026-06 (Iteration 12)
- **Kantonswappen** als Inline-SVG (SZ, ZH, SG, GR) auf Homepage-Pricing, LocPrices und OtherLocationsSection — Multi-Canton-Detection rendert mehrere Schilder bei kombinierten Labels
- **Buchung-Seite VOLLSTÄNDIG inline-editierbar**: Hero overline/title/intro (Content-Keys `buchung_overline_de/en`, `buchung_title_de/en`, `buchung_intro_de/en`); Paket-Titel/Subtitle/Preis/Old-Price/Highlight/Features-Liste/Popular-Flag/Delete (via PATCH /api/packages/{slug}); +Paket-Button (POST /api/packages)
- **Galerie auf Homepage** in uniformes `aspect-square` Grid (2/3/4 Spalten responsive) statt Mosaic
- **Diplome & Zertifikate**: Neue Collection `certificates`, GET public + POST/PATCH/DELETE admin; `<CertificatesDialog/>` Modal via Button "Alle Diplome & Zertifikate ansehen" unter About-Stats; 4 Default-Zertifikate seeded; Admin kann hochladen/umbenennen/Jahr setzen/löschen direkt im Modal

## Test Credentials
admin@saferide.ch / SafeRide2026!

## P1 / P2 / P3 Backlog
- **P1 – Stripe-Integration** für direkte Bezahlung der Pakete und Probelektion (Pakete sind bereits modelliert)
- **P1 – E-Mail-Benachrichtigungen** an Nadine bei Kontaktanfrage UND bei neuer Buchung + Bestätigung an Schüler:in (Resend/SendGrid)
- **P1 – Admin-Dashboard-Tabs** für Blog (Drafts/Veröffentlicht), Buchungen (Pending/Bestätigt), Pakete
- **P1 – PATCH-Pfad-Allowlist** für `/api/content` und `/api/locations/{slug}` (Hardening)
- **P1 – Bookings-Status-Enum** als Pydantic Literal (verhindert beliebige Status-Strings)
- **P1 – Selbst-gehostete Hero-Bilder** für die 11 Standorte statt Pexels (Permanenz) – Admin kann via Inline-Upload austauschen
- **P2 – Hydration-Warning beheben**: `<option>`-Children werden vom Visual-Editor mit `<span>` umschlossen (React-Warnung im Console, keine Funktionsstörung)
- **P2 – Shadcn-Calendar** statt nativem `<input type="date">` auf der Buchungsseite
- **P2 – Blog-RSS-Feed** + Share-Buttons + verwandte Beiträge
- **P2 – Booking-Package-Snapshot vervollständigen** (features_de, duration_minutes)
- **P2 – Cache-Control-Header** auf `/api/locations/{slug}` (mostly-static)
- **P2 – Native `confirm()` ersetzen** durch Radix AlertDialog (LegalPage, LocFaq, BlogPost-Delete)
- **P2 – Locations in Footer cachen** statt N Requests pro Session
- **P2 – aria-pressed** auf Buchungs-Paket-Cards (a11y)
- **P3 – Multi-Instructor-Teamseite** + Author-Profile auf Blog
- ✅ **P2 – Routing-Refactor (DONE 2026-06, Iteration 15)**: `server.py` von 1580 → 76 Zeilen geschrumpft. Aufgesplittet in `core/` (db, security, storage), `models/schemas.py`, `seeds/` (defaults, startup), `routers/` (11 fokussierte Router: auth, content, testimonials, gallery, contact, uploads, locations, blog, bookings, entities, sitemap). 36/36 Backend-Tests grün, keine Verhaltensänderungen.
- ✅ **P2 – Comprehensive SEO Upgrade (DONE 2026-06, Iteration 16)**:
  - `public/index.html`: `<html lang="de">`, echter Title + Description, Open Graph (8 Tags), Twitter Card, Favicon (Brand-Logo), Theme-Color, Preconnect, statische `LocalBusiness` JSON-LD mit Phone/Hours/Rating
  - `public/robots.txt`: absolute Sitemap-URL, explizites Allow für GPTBot/ChatGPT-User/ClaudeBot/PerplexityBot/Google-Extended (Sichtbarkeit in AI-Suchen)
  - Neue `<Seo />` React-Komponente (`/components/site/Seo.jsx`): verwaltet imperativ `<title>`, `<meta description>`, OG, Twitter, Canonical, hreflang (de/en/x-default), `<html lang>` reaktiv und JSON-LD pro Seite. Konvertiert relative og:image-URLs automatisch zu absolute https.
  - JSON-LD pro Seite: `FAQPage` (Home + Locations), `LocalBusiness` mit Adresse + Canton (Locations), `BreadcrumbList` (Locations + BlogPost), `HowTo` (Ablauf), `Course` (VKU), `Blog` (BlogList), `BlogPosting` mit Author/Publisher/Image (BlogPost), `ItemList` mit Product+Offer (Buchung), `Organization` mit subOrganization (Partner)
  - Alle 9 Pages (Home, LocationPage, AblaufPage, VkuPage, LegalPage, BlogList, BlogPost, BuchungPage, PartnerPage) verwenden jetzt `<Seo />`
  - Frontend Tests: 75/75 (100%) durch `testing_agent_v3_fork` verifiziert
- ✅ **UX / Content Polish (DONE 2026-07, Iteration 17)**:
  - Emergent Badge (unten rechts) entfernt aus `public/index.html`
  - Top-Menü ohne "Bewertungen" und "Galerie" (Sections existieren weiter, sind nur nicht mehr im Nav verlinkt)
  - "Probelektion" komplett ersetzt durch "Lektion" (11 Content-Keys, 3 EN-Literale in WhatsAppFab/HomeFaq/BuchungPage, 7 JSX-Code-Änderungen in Location/Ablauf/Blog/Buchung, FAQ[6] in allen 11 Location-Docs, Booking-Package umbenannt: `probelektion-50` → `einzellektion-50` "Einzellektion"/"Single lesson")
  - **Mehr Farbe** an den Fahrschulautos (coral/orange/rot) orientiert: neue CSS-Tokens `--sr-blush`, `--sr-peach`, `--sr-amber`, `--sr-fire`, `--sr-sunset-a/b/c`; neue Utility-Classes `.bg-blush-soft`, `.bg-sunset-band`, `.bg-sunset-soft`, `.icon-bubble-accent`. WhySafeRide-Section jetzt mit Sunset-Soft-Gradient-BG; Services-Icons + WhySafeRide-Pillars mit Coral-Gradient-Bubbles; Pricing "Beliebt"-Card mit warmem Sunset-Gradient statt Dark-Navy.
  - **Neue Social-Feed-Section** (`SocialFeed.jsx`) unten auf der Homepage vor Contact: Zwei Karten (Instagram + TikTok), jede mit 6 bzw. 3 CMS-editierbaren Foto-Kacheln, Follow-Buttons zu den echten Profilen. Voll editierbar über Wix-Style CMS (Kachel-Bild + Link-URL). Keine externen Widget-Abos nötig.
- ✅ **Location-Set Erweiterung & UX-Feinschliff (DONE 2026-07)**:
  - 3 neue Standorte hinzugefügt: Wetzikon (ZH), St. Gallen (SG), Domat/Ems (GR) → 14 total.
  - Elfsight Google-Reviews-Widget läuft global auf allen Location-Landingpages.
  - Footer breiter, kleinere Schrift → alle 14 Standorte auf einer Zeile.
  - Treffpunkte-Sektion: Karte + Foto nebeneinander (neues `meet_image_url` mit Upload-Overlay).
  - Neue `Speedo.jsx`-Komponente (SVG mit animiertem Nadel-Sweep via IntersectionObserver + easeOutCubic) ersetzt die 3 farbigen Stat-Rechtecke in der Über-mich-Sektion.
  - "11" → "14 Standorte" in Header, Seeds und DB.
- ✅ **VKU-Anmeldeformular + Preis-Konsolidierung + Location-Scoping (DONE 2026-07)**:
  - **VKU-Formular** ersetzt die alte "Achtung: Wichtige Infos"-Sektion auf `/vku-unterricht`. Felder: Vorname, Name, E-Mail, Telefon, Geburtsdatum, Kursauswahl (Dropdown auto-generiert aus `content.vku.months` – jede Session eine Option), Bemerkungen. POST an neues `/api/vku/registrations`.
  - **Backend**: `models/schemas.py` neue `VkuRegistration`/`VkuRegistrationCreate`, `routers/vku.py` mit POST (public) + GET/PATCH/DELETE (admin), registriert in `server.py`.
  - **Admin-Tab "VKU-Anmeldungen"** (`components/admin/VkuRegistrationsViewer.jsx`) – Liste mit Ungelesen-Zähler, Detail-Ansicht mit Kurs-Highlight, Löschen, Mark-as-read.
  - **Preis-Konsolidierung**: Startseite-Preise-Sektion und Buchung-Pakete lesen nun BEIDE aus derselben Quelle (`/api/packages`). `content.pricing.plans` wird ignoriert; nur noch Title/Subtitle/Note editierbar. LocationPage nutzt jetzt `<Pricing lockedCanton={loc.canton}>` statt der alten `<LocPrices>`.
  - **Kanonische Paketstruktur** (7 Pakete): `pkw-45` (ZH/SZ/SG 90), `pkw-60` (ZH/SZ/SG 120), `pkw-50-gr` (GR 110), `anhaenger-45` (alle 120), `5er-karte` (ZH/SZ/SG 440), `10er-karte` popular (ZH/SZ/SG 850), `vku-8h` (alle 240). Migration in `seeds/startup.py` wipe-t Legacy-Pakete einmalig.
  - **Kanton-Tabs** auf Startseite + Buchung (ZH/SZ/SG/GR). Location-Landingpages: locked auf loc.canton, keine Tabs. Cards zeigen Kanton-Badges.
  - **API-Filter** `/api/packages?canton=ZH` – leere `cantons` = überall verfügbar.
  - **Admin PackagesManager erweitert**: gruppiert nach Kanton-Signatur, Klick-zu-Toggeln Kanton-Pillen pro Paket, Filter-Bar (Alle/ZH/SZ/SG/GR). Zentrale Preisverwaltung ohne Umweg über Standort-spezifische Duplicate.
  - **3 neue Standorte** hinzugefügt in `/app/backend/default_pages.py`: Wetzikon (ZH), St. Gallen (SG), Domat/Ems (GR). Gesamtzahl jetzt 14. Idempotenter Seed fügt sie beim Backend-Start automatisch der Mongo-DB hinzu.
  - **Google-Reviews-Widget** (Elfsight) läuft auf allen Location-Landingpages automatisch via globales `content.reviews_embed_html` + `reviews_embed_enabled` (bereits im Code, verifiziert auf `/fahrschule-altendorf` mit echten Reviews).
  - **Footer** (`/app/frontend/src/components/site/Footer.jsx`): Standorte-Spalte von `md:col-span-5` → `md:col-span-6`, Brand von 4 → 3 Spalten reduziert, Text auf `text-[13px]` verkleinert, `whitespace-nowrap` erzwingt eine Zeile pro Standort. Alle 14 Standorte passen jetzt sauber in 3 Spalten × 5 Reihen.
  - **Treffpunkte** (`/app/frontend/src/components/location/LocMeetMap.jsx`): Layout umgebaut auf Info(4) + Map(4) + Foto(4). Neues Feld `meet_image_url` mit `EditableImage`-Upload-Overlay; Karte und Foto sind gleich gross und nebeneinander. Beide haben feste Corner-Labels ("Karte" / "Treffpunkt").
  - **Animierte Tacho-Statistiken** auf der Startseite: Neue Komponente `/app/frontend/src/components/site/Speedo.jsx` (Pure-SVG, ohne Extra-Abhängigkeit) mit 240°-Bogen, farbigem Fill, 11 Tick-Marks und Nadel, die per `IntersectionObserver` + `requestAnimationFrame` mit `easeOutCubic` auf ihren Zielwert sweept. In `About.jsx` ersetzen 3 Speedos die farbigen Rechtecke (Coral 86%, Blue 62%, Amber 74%).
  - "11 Standorte" → "14 Standorte" in `TopContactBar.jsx` (Header), `defaults.py` (Seeds für neue Installs) und DB (`homepage_faqs.0.answer_de/en`, `why_safe_ride.pillars.4.title_en`) via PATCH-API aktualisiert.
  - TikTok-Kachel-Layout adaptiv: 1 URL → zentriert, 2 URLs → 2 Spalten, mehr → 2/3-Spalten. Instagram bleibt 3-Spalten-Grid.
  - TikTok-Tile mit fixem `h-[560px]` (statt `aspect-[9/16]`), da TikTok-Embed Chrome (Username/Likes/Hashtags) enthält und sonst abgeschnitten wird.
  - **TikTok-Karte visuell an Instagram angeglichen (2026-07)**: Weisser Karten-Hintergrund statt Navy-Dark, Coral-Icon-Bubble, Coral-`Folgen`-Button, hell-graue Edit-Mode-Inputs — Instagram- und TikTok-Card sind nun optisch identisch.
  - Runtime-Error-Overlay-Suppression in `public/index.html` gehärtet: Capture-phase `stopImmediatePropagation`, `window.onerror`-Fallback, PLUS `MutationObserver` + periodisches `setInterval(500ms)`, das das webpack-dev-server-`<iframe id="webpack-dev-server-client-overlay">` per `contentDocument.body.textContent`-Check bei "Script error"/"ResizeObserver loop"-Meldungen entfernt (dev-only, Production unbetroffen).
- ✅ **Motorsport/Racing Design-Variante (DONE 2026-07)** unter `/preview/sport`:
  - Vollständig isolierte Alternative-Homepage, aktuelles Live-Design bleibt 100% unverändert.
  - Neuer Ordner `/app/frontend/src/components/sport/` (PreviewBanner, SportHeader, SportHero, SportMarquee, SportAbout, SportWhy, SportStatsBar, SportServices, SportFleet, SportPricing, SportContact, SportFooter) + Page `/app/frontend/src/pages/SportPreview.jsx`.
  - Scoped CSS in `/app/frontend/src/sport.css` (nur unter `.sport-root` aktiv): Font-Imports Bebas Neue + Outfit + JetBrains Mono, Carbon-Textur, Checker-Pattern, Speedlines, Skew-Buttons.
  - Palette: Deep-Obsidian `#09090b` + Racing-Red `#e11d48` + Pure-White. Diagonale Grid-Clip-Cards, Rev-Counter-Visual, Marquee mit Checkered-Flag-SVGs.
  - Sektions-Reihenfolge: Hero → Marquee → About (Pilot-Karte) → Why (Data-Cards) → Stats → Services → Fleet → Pricing (Race Packages) → Boxenstopp → Footer.
  - Nutzt CMS-Content read-only via `useEdit()`, Kontaktformular postet an gleichen `/api/contact`-Endpoint.
  - Fester Preview-Banner mit "Zur Live-Site"-Link + zusätzlicher Rück-Link im Sport-Footer. WhatsApp-FAB auf `/preview/*` deaktiviert.
- ✅ **Elegant Premium Design-Variante (DONE 2026-07)** unter `/preview/elegant`:
  - Zweite vollständig isolierte Alternative, Live-Design unverändert.
  - Ordner `/app/frontend/src/components/elegant/` (ElegantPreviewBanner, ElegantHeader, ElegantHero, ElegantAbout, ElegantWhy, ElegantServices, ElegantFleet, ElegantPricing, ElegantContact, ElegantFooter) + Page `/app/frontend/src/pages/ElegantPreview.jsx`.
  - Scoped CSS in `/app/frontend/src/elegant.css` (nur unter `.elegant-root`): Playfair Display + Cormorant Garamond + Manrope, Champagne-Cream `#faf6f0` + Midnight-Navy `#0d1b2a` + Champagne-Gold `#c9a961`, gold-gerahmte Bilder, römische Nummerierung, Ornament-Divider.
  - Design-Sprache: Luxus-Automobilmarken-Feel, ruhige Motion, sehr grosszügige vertikale Rhythmik, italic Serif-Akzente auf goldenen Punkten & Wörtern.
  - Sektions-Reihenfolge: Hero → About (Portrait-Frame) → Why (Roman-Numeral-Pillars) → Services (Magazin-Index) → Fleet (Luxus-Cards) → Pricing (Featured Gold-Highlight) → Persönlicher Kontakt → Footer.
  - **User-Feedback 2026-07: Vom Nutzer abgelehnt** ("elegant fällt definitiv weg"). Variante bleibt für Referenz erhalten.
- ✅ **Vivid (jung, farbig, modern) Design-Variante (DONE 2026-07)** unter `/preview/vivid`:
  - Dritte vollständig isolierte Alternative, Live-Design unverändert.
  - Ordner `/app/frontend/src/components/vivid/` (VividPreviewBanner, VividHeader, VividHero, VividAbout, VividWhy, VividServices, VividFleet, VividPricing, VividContact, VividFooter) + Page `/app/frontend/src/pages/VividPreview.jsx`.
  - Scoped CSS `/app/frontend/src/vivid.css` (nur unter `.vivid-root`): Space Grotesk + Instrument Serif italic + Inter, Bright-Cream `#fef9f4` als Basis (kein Schwarz), Electric-Blue `#3b5bff` + Hot-Pink `#ff3b8b` + Lime-Punch `#c8ff4d` + Sunshine-Yellow `#ffd60a` + Mint & Lavender-Pastels.
  - Design-Sprache: Neo-Brutalism-Cards mit 2px schwarzem Border und harten Offset-Shadows, sticker-artige rotierte Pill-Badges, Marker-Highlight-Underlines auf Schlüsselwörtern, Blur-Blobs im Hintergrund, spielerische Micro-Rotations, italic Serif-Akzente auf Punkten & Highlight-Wörtern.
  - Sektions-Reihenfolge: Hero → About (Portrait mit Stickers) → Why (Kaleidoskop-Pillars) → Services (Farb-Grid) → Fleet (Play-Cards) → Pricing (Pink-Featured) → Contact (Lime-Panel) → Footer.
  - Auch hier: Fixer Preview-Banner (lime) + Rück-Link im Footer. WhatsApp-FAB auf `/preview/*` ausgeblendet.
- ✅ **Livery (Fahrzeug-Wrap inspiriert) Design-Variante (DONE 2026-07)** unter `/preview/livery`:
  - Vierte vollständig isolierte Alternative, Live-Design unverändert.
  - Ordner `/app/frontend/src/components/livery/` (LiveryPreviewBanner, LiveryHeader, LiveryHero, LiveryAbout, LiveryWhy, LiveryServices, LiveryFleet, LiveryPricing, LiveryContact, LiveryFooter) + Page `/app/frontend/src/pages/LiveryPreview.jsx`.
  - Scoped CSS `/app/frontend/src/livery.css` (nur unter `.livery-root`): Anton (komprimierte Renn-Display-Typo) + Caveat (handgeschriebener "safe ride"-Script wie auf den Auto-Wraps) + Manrope (Body). Warm-Newsprint-Base `#f2ede4`, Wrap-Red `#c9302c` + Wrap-Navy `#1a2332` + Safety-Yellow `#f2c94c` (Farbcodes direkt aus den echten Audi/Opel/Range-Rover-Wraps abgeleitet).
  - Design-Sprache: Rally-Team-Livery meets Editorial-Magazin — gelb-schwarze Sicherheits-Tape-Streifen, runde Rennnummer-Badges mit Hard-Offset-Shadow (N°1, 01–06, P1–P4, GO), wrap-cut-diagonale CTA-Buttons, "Grid P1"-Sticker, rally-Stripe-Divider, foto-forward Fleet-Rows im Team-Roster-Layout, alternierende Rot/Navy/Weiss-Reihen die die Wrap-Farbpalette der drei Fahrzeuge zitieren.
  - Sektions-Reihenfolge: Hero (mit realem Audi-S3-Photo + Race-#01) → About (Portrait mit Rot-Offset-Frame + N°1) → Why (Rot/Navy/Weiss-Pillars mit Tape-Ecken) → Services (Spec-Sheet mit Riesen-Zahlen) → Fleet (Full-Width-Team-Rows) → Pricing (P1–P4-Cards) → Contact (Navy-Panel mit "GO"-Sticker) → Footer (Deep-Navy mit Riesen-Script-Signature).

- ✅ **P0-Bugfixes: Spacebar-CMS + Info-Box + Blog-Add (DONE 2026-02-07, Iteration 21)**:
  - **Spacebar-Bug behoben** in `/app/frontend/src/components/site/EditablePackageCard.jsx`: Der äussere Card-Container hatte `role="button"` + `onKeyDown` der Space & Enter mit `preventDefault()` fürs Card-Select behandelte. Da onKeyDown bubbelt, fraß dies Leerzeichen in verschachtelten contentEditable-Feldern (Titel, Subtitel, Feature, Highlight). Fix: `if (e.target !== e.currentTarget) return;` Guard – nur direkt auf der Card gedrückte Tasten triggern jetzt Select.
  - **Versicherungspauschale-Info-Box** in `Pricing.jsx`: alte 1-zeilige `<p class="text-sm">` durch grosse `border-2 border-[#ff5a36]`-Box mit ShieldCheck-Icon-Bubble, "WICHTIGER HINWEIS"-Label und `text-lg`-Body ersetzt. Erscheint auf Homepage `/`, `/buchung` und allen 14 Location-Landingpages (via geteilter `<Pricing lockedCanton>`-Komponente). data-testid=`pricing-insurance-box`.
  - **Blog-Add im Admin-Dashboard**: `BlogManager` in `/app/frontend/src/components/admin/EntityManagers.jsx` erweitert um Inline-Formular mit "+ Neuer Beitrag"-Toggle. Nur zwei Pflichtfelder (Titel DE / Titel EN optional), Slug wird automatisch aus Titel + kurzem Timestamp-Suffix generiert. POST an `/api/blog`. Inhalte (Text, Bild, Tags) werden danach direkt auf der Website via Inline-CMS bearbeitet, konsistent mit dem Wix-Style-Editing-Konzept. `Wrapper`-Komponente um `right`-Slot erweitert. data-testid: `admin-blog-add-toggle`, `admin-blog-add-form`, `admin-blog-add-title-de/en`, `admin-blog-add-submit`.
  - **Dead-Code entfernt**: `/app/frontend/src/components/location/LocPrices.jsx` gelöscht (wurde nirgends importiert; Location-Seiten nutzen `<Pricing lockedCanton>` seit dem Preis-Konsolidierungs-Refactor).
  - **Backend-Regression-Suite**: neue Datei `/app/backend/tests/test_p0_fixes.py` (9 Tests, 100% grün) für Blog-CRUD-Roundtrip, Package-PATCH-mit-Leerzeichen, unauth-403 und `/api/content` Insurance-Text-Presence.
  - Verifiziert per `testing_agent_v3_fork` (iteration_21): 3/3 CMS-Felder Space-typing OK, Info-Box auf Home + allen 14 Locations sichtbar, Blog-Create-Flow inkl. Öffnen/Löschen funktional.

## P0/P1/P2 Backlog Update (2026-02-07)
- ✅ Alle 3 P0-Bugs aus User-Nachricht vom 07.02.2026 gefixt und getestet.
- ✅ **UX-Batch 07.02.2026 (Iteration 22) — 5 Änderungen (DONE, 26/26 Backend + 5/5 Frontend green):**
  - **Marquee/Laufschrift**: `bg-black text-white`, keine Farben, kein Coral-Border mehr (`Marquee.jsx`).
  - **Hero-Highlight ("Anders. Besser. Mutiger.")**: Farbe von `#ff5a36` → `#dc2626` (Rot statt Orange, `Hero.jsx`).
  - **About-Speedos editierbar**: `Speedo` akzeptiert jetzt optional `children`. In `About.jsx` sind Wert & Label mit `<Editable>` umschlossen (Pfade `about.stat{n}_value`, `about.stat{n}_label_{de|en}`).
  - **WhySafeRide-Grid**: Asymmetrisches 12-col-Layout ersetzt durch `grid-cols-1 sm:grid-cols-2 lg:grid-cols-3` (alle 6 Cards gleich breit, `Δ < 0.02px`). Padding von `p-7/p-9` → `p-6/p-7`. Pillar-Bodies via einmalige Migration `_migrate_why_pillar_bodies_short()` in `startup.py` gekürzt (nur wenn body_de exakt altem Default entsprach; wp5 zusätzlich per API-PATCH weil vom Kunden bereits editiert).
  - **4 Kantonswappen auf wp5**: Neue conditional Rendering-Zeile in `WhySafeRide.jsx` (`p.icon === "MapPin"` → 4 `<CantonWappen>` ZH/SZ/SG/GR zwischen Titel und Body). testid `why-pillar-4-wappen`.

- ✅ **Iteration 24 (07.02.2026) — Couture Design-Variante unter `/preview/couture` (DONE)**:
  - Fünfte vollständig isolierte Design-Vorschau. Live-Design bleibt zu 100% unangetastet.
  - Ein einzelnes Page-File `/app/frontend/src/pages/CouturePreview.jsx` (~750 LOC) mit allen 8 Sektionen inline (Preview-Banner, Header, Hero, Marquee, About, Why, Fleet, Pricing, Contact, Footer). Scoped CSS `/app/frontend/src/couture.css` (alle Regeln unter `.couture-root`).
  - **Design-Sprache**: Editorial × Motorsport (Vogue-Magazin trifft F1-Pit-Lane). Deep-Noir `#0b0b0f` + Cream-Parchment `#f2ecdf` + Champagner-Gold `#c9a961` + Racing-Rot `#e6122e` + Hot-Pink `#ff2b6b`.
  - **Typografie**: Playfair Display Italic (elegant serif) für Titel + Cormorant Garamond (elegant serif) für Body + Bebas Neue (kondensiert uppercase) für Labels/Buttons/Nav.
  - **Elegant edel**: Ausgabenreferenz "Nr. 01 · Feb 2026 · The Driving Issue · CHF 0.00", champagnerfarbene Haarlinien-Divider, Italic-Serif-Pull-Quotes, Portrait-Frame mit Fine-Gold-Rand, editorial "0X." Nummerierung, magazine-cover Layout.
  - **Sportlich frech**: Race-Number-Badges (01, 02, P1, P2, CTA) mit Hard-Offset-Scarlet-Shadow, diagonaler Rot-Sash "FRESH · FEARLESS · FAST", roter Attitude-Underline-Stroke, bold uppercase "Anders · Besser · Mutiger.", Racing-Red-CTA-Buttons.
  - Route in `App.js` unter `/preview/couture` registriert. Alle bestehenden Preview-Routen (/preview/sport, /vivid, /livery, /elegant) funktionieren unverändert.
  - Portrait-Fallback nutzt echtes hochgeladenes Hero-Bild via `content.hero.image_url`.
  - testids: `couture-preview-page`, `couture-preview-banner`, `couture-preview-back-to-original`, `couture-header`, `couture-hero`, `couture-hero-title/subtitle/cta-*`, `couture-about`, `couture-about-stat-{0,1,2}`, `couture-why`, `couture-why-pillar-{0..5}`, `couture-fleet`, `couture-fleet-{0,1,2}`, `couture-pricing`, `couture-plan-{0,1,2}`, `couture-contact`, `couture-contact-phone/email`, `couture-footer`.


- ✅ **Iteration 23 (07.02.2026) — Lernfahrerausweis-Upload + Originale Kantonswappen (DONE, 36/36 Backend + 5/5 Frontend green):**
  - **Originale Kantonswappen ZH/SZ/SG/GR** ersetzen die selbst gebauten stilisierten SVGs. 4 Wikimedia-Commons Public-Domain SVGs unter `/app/frontend/public/wappen/{ZH,SZ,SG,GR}.svg` (ZH 1KB, SZ 2.5KB, SG 1.3KB, GR 4.3KB). `CantonWappen.jsx` rendert nun `<img src="/wappen/{code}.svg" loading="lazy" decoding="async" data-testid="canton-wappen-{code}">`. Multi-Code Regions (z.B. "Kanton ZH / SZ") werden weiterhin unterstützt.
  - **Lernfahrerausweis-Upload im VKU-Formular** (`VkuRegistrationForm.jsx`): Neuer Upload-Button vor "Bemerkungen". Hidden `<input type="file">` + Dashed-Border-Button. Akzeptiert JPG/PNG/WebP/PDF bis 8 MB. Sobald eine Datei gewählt wird, POST an `/api/vku/permit-upload` sofort; Button wird durch grünen "Datei angehängt"-Pill mit X-Button ersetzt. testids: `vku-form-permit-input`, `vku-form-permit-upload-btn`, `vku-form-permit-uploaded`, `vku-form-permit-clear`.
  - **Backend**: Neuer PUBLIC-Endpunkt `POST /api/vku/permit-upload` in `routers/vku.py` (kein Auth). Payload multipart `file`. Validiert MIME zuerst (400) dann Size (413, max 8 MB). Speichert unter `saferide/vku-permits/{uuid}.{ext}` via `put_object`. Returns `{path, url:"/api/files/<path>", filename, kind:"image"|"pdf"}`.
  - **Schema**: `VkuRegistrationCreate` erweitert um `permit_file_url:str=""` und `permit_file_name:str=""` (beide optional).
  - **Storage**: `core/storage.py` erweitert um `ALLOWED_DOCUMENT_TYPES={"application/pdf":"pdf"}` und `MAX_DOCUMENT_BYTES=8*1024*1024` (getrennt von IMAGE 10 MB / VIDEO 60 MB).
  - **Admin-Viewer**: `VkuRegistrationsViewer.jsx` zeigt bei ausgewählter Anmeldung eine neue "Lernfahrerausweis"-Sektion mit Öffnen-Link (`vku-registration-permit-link`) sobald `permit_file_url` gesetzt.
  - Verifiziert per Playwright E2E: anonymous Formular ausfüllen → PNG hochladen → Success → Admin sieht Row mit funktionierendem Datei-Link.

- ✅ **Iteration 25 (07.02.2026) — Locations, FAQ-Template, Dog-Photo, Footer-Silhouette (DONE, 40/40 Backend + 12/12 Frontend green):**
  - **Neue Standorte + Kaltbrunn statt St. Gallen**: 4 neue Locations (Reichenburg SZ, Kaltbrunn SG, Zizers GR, Landquart GR). St. Gallen entfernt via `db.locations.delete_one({"slug": "st-gallen"})` in `startup.py`. Total jetzt **17 Landing Pages** (vorher 14).
  - **"Hier fahren wir" ersetzt "Prüfungsstrecken"**: Neuer kompakter 2-Karten-Layout in `LocRoutes.jsx`: Card 1 mit Feature-Chips (Autobahn, Kreisel, Landstrasse, Tempo 30, …), Card 2 mit Nachbar-Ortschafts-Chips (SEO). Beide via Inline-CMS als kommagetrennte Strings editierbar (`here_we_drive_features`, `here_we_drive_places`). Migration in `startup.py` benennt `exam_routes_title_de` auf allen bestehenden Locations um.
  - **Zentrales FAQ-Template**: Neues `content.location_faq_template` mit 15 FAQs und `{name}`-Platzhalter. `LocFaq.jsx` liest daraus, ersetzt `{name}` zur Render-Zeit mit `loc.name`. Bearbeitung EINMAL zentral → erscheint sofort auf ALLEN 17 Standort-Seiten. Im Edit-Mode wird der RAW-Text mit `{name}`-Platzhalter angezeigt (damit Admin ihn nicht versehentlich hart durch einen Ortsnamen ersetzt). Fallback auf legacy `loc.faqs` wenn Template fehlt.
  - **Hunde-Foto-Slot in About**: Neuer editierbarer Bild-Slot unter dem Portrait mit "AN BORD"-Badge + Bildunterschrift. Fields: `about.dog_photo_url`, `about.dog_caption_de/en`. Nur im Edit-Mode sichtbar wenn leer (Placeholder-Bild); für Besucher sichtbar sobald hochgeladen. testid `about-dog-slot`.
  - **Audi-Silhouette-Slot im Footer**: Neuer editierbarer Bild-Slot unter Kontakt (Phone/Email). Field: `contact.footer_image_url`. Nur im Edit-Mode sichtbar wenn leer; für Besucher sichtbar sobald hochgeladen. testid `footer-brand-image-slot`.
  - **Migration in `startup.py`**: löscht st-gallen, ergänzt fehlende Felder auf allen bestehenden Locations (title-Umbenennung nur wenn noch auf altem Default, sonst unverändert).
  - Verifiziert per Playwright: 4 neue Pages rendern, Reichenburg zeigt 5 Feature-Chips + 5 Place-Chips, FAQ-Substitution funktioniert (`Fahrstunde in Reichenburg` vs `Fahrstunde in Kaltbrunn`), Admin-Edit zeigt `{name}`-Raw-Placeholder, beide Slots im Edit-Mode sichtbar mit Placeholder, im Read-Mode korrekt versteckt.

- ✅ **Iteration 26 (08.02.2026) — PHASE 1: Fahrkontrolle (elektronisches Schülerblatt) (DONE, 42/42 Backend + 12/12 Frontend green):**
  - **Schüler-Datensatz**: Neue Collection `students` mit CRUD unter `/api/students` (Admin-Auth). Felder: first_name, last_name, street, zip, city, phone, email, category, instructor, start_date, prep_exam_date, exam_date, notes, archived, created_at.
  - **Master-Daten (vollständig DB-getrieben, im Admin verwaltbar)**: Kategorien, Unterpunkte, Strecken jeweils in eigener Collection. Auto-Nummerierung durch `order`-Feld mit 10-er-Schritten. Reorder via ArrowUp/Down. Rename inline, Delete kaskadiert (Category-Delete löscht deren Unterpunkte).
  - **Seed-Daten (idempotent, nur wenn Collections leer)**: 6 Kategorien (Vorschulung/Grundschulung/Hauptschulung/Perfektionsschulung/Manöver/Vorprüfung), 35 Unterpunkte verteilt 5/7/9/5/5/4, 12 Strecken (Passugg, Lenzerheide, Haldenstein, Landquart, Felsberg, Chur Zentrum, …). Alles nach Erstinstallation frei editierbar.
  - **Lektionen**: Neue Collection `student_lessons`, pro Schüler auto-nummeriert (L1/L2/L3 …), Felder date/duration_min/routes (Multi-ID)/notes. DELETE Lektion → kaskadiert zu Assessments.
  - **Assessments** (Bewertungs-Zellen): Neue Collection `student_assessments` mit UNIQUE-Index auf (student_id, subitem_id, lesson_id). PUT-Upsert. Werte `1/2/3/4/X`. Wenn value UND comment leer → Zelle wird gelöscht. Cascade auf Student-Delete + Lesson-Delete.
  - **Frontend – Admin-Tab „Schüler" (jetzt Default-Tab)**: Liste + „+ Neuer Schüler" Inline-Form + Suche. Klick auf ÖFFNEN → `/admin/students/:id` Detail-Page.
  - **Frontend – Student-Detail-Page mit 6 Sub-Tabs**: Übersicht (Felder editierbar), Fahrstunden/Rechnungen/Aktivitäten/Dokumente (Placeholder für Phase 2), **Fahrkontrolle** (Default aktiv).
  - **Frontend – Fahrkontrolle-Matrix**: Kategorien × Unterpunkte × Lektionen. Sticky left column, horizontales Scrolling auf schmalen Geräten. Klick auf Zelle → **Touch-optimiertes RatingPopup** mit 5 grossen farbcodierten Buttons (1=rot / 2=orange / 3=hellgrün / 4=dunkelgrün / X=grau) + Kommentar-Textarea + Save/Leeren/Abbrechen. Zellen mit Kommentar zeigen kleines Notiz-Icon in der Ecke.
  - **Frontend – Gefahrene Strecken**: Pro Lektion Popup mit Multi-Select der Strecken. Übersicht als blaue Pills unter der Matrix.
  - **Frontend – Admin-Tab „Fahrkontrolle-Stammdaten"**: 3-Spalten-Layout für Kategorien, Unterpunkte (nach Kategorie gefiltert), Strecken. Add/Rename/Reorder/Delete pro Zeile.
  - **iPad-Optimierung**: Touch-Targets ≥ 44 px, Popup slidet auf schmalen Screens von unten ein.
  - **Backend-Tests** in `/app/backend/tests/test_iteration26_fahrkontrolle.py` (13 Tests, alle grün) — Cascade-Delete, Reorder, Assessment-Upsert-Semantik verifiziert.
  - **Zukunftssicher**: Alle Daten DB-basiert (nichts hardcoded), Assessments-Struktur (Timestamp + Editor) so aufgebaut, dass Phase 2 (Ausbildungsfortschritt %, Historie, PDF) + Phase 3 (KI-Analyse) direkt anschliessen können.
  - **Nächste Phasen (Backlog)**: Phase 2 = Fortschritts-Analyse in % pro Kategorie + gesamt, farbliche Themen-Hervorhebung, Änderungs-Historie, A4-PDF-Export mit Ausbildungsjournal. Phase 3 = KI-Assistent (Prüfungsreife, Themenvorschläge, Zusammenfassung).
- ✅ **Iteration 27 (09.02.2026) — PHASE 2: Fahrkontrolle Autosave + Datum DD/MM/YYYY + PDF-Export (DONE, 20/20 Backend + 15/15 Frontend green):**
  - **Autosave** (User-Präferenz A): Klick auf eine Bewertung (1/2/3/4/X) speichert sofort via `PUT /api/fahrkontrolle/students/{id}/assessments`. Popup bleibt geöffnet, damit direkt ein Kommentar hinzugefügt werden kann. Kommentar speichert automatisch beim Verlassen der Textarea (onBlur). Kleines grünes „Gespeichert ✓"-Pill flackert im Popup-Header (1.4 s). Redundante PUTs werden über `lastPersistedComment`-Ref verhindert.
  - **RatingPopup.jsx** komplett überarbeitet: `Speichern`-Button entfernt (weil autosave), neuer `Fertig`-Button schliesst das Popup. `Leeren`-Button löscht die Zelle vollständig und schliesst. testids: `rating-popup-saved-flash`, `rating-popup-done`, `rating-popup-delete`.
  - **Datum-Format strikt `DD/MM/YYYY`**: `formatDateDMY()`-Helper mit Regex-Validation ersetzt das alte `.slice(5)`-MM-DD. Angewendet auf allen Lektions-Kopfzeilen. testid `fahrkontrolle-lesson-date-{N}`.
  - **Spalten-Ausrichtung perfektioniert**: `<th>` und `<td>` beide auf `w-[76px] min-w-[76px]` fixiert; Header-Content in `w-11 mx-auto` Wrapper, Cell-Buttons `w-11 h-11 mx-auto`. Diff bounding-box = 0.0 px (per Playwright verifiziert).
  - **PDF-Export Phase 2**: Neuer Backend-Router `/app/backend/routers/fahrkontrolle_pdf.py` mit `GET /api/students/{id}/fahrkontrolle.pdf`. Verwendet **ReportLab 5.0.0** (in `requirements.txt` gepinnt). A4 Querformat.
    - **Seite 1 — Matrix**: Kopfblock mit Schülerdaten (Name, Kategorie, Fahrlehrer, Wohnort, Ausbildung seit, Vor-/Prüfungsdatum), volle Bewertungsmatrix (Kategorien × Unterpunkte × Lektionen) auf EINER Seite. Zeilenhöhe schrumpft automatisch, wenn viele Lektionen. Farbcodierte Zellen (rot #dc2626 / orange #f97316 / hellgrün #84cc16 / dunkelgrün #166534 / grau #94a3b8). Orange Punkte in der Ecke markieren Kommentare. Streckenzusammenfassung pro Lektion in einer letzten Zeile.
    - **Seite 2 — Ausbildungsjournal**: Chronologische Liste aller Kommentare, sortiert nach Lektionsnummer + Kategorie- + Unterpunkt-Reihenfolge. Pro Eintrag: farbige Bewertungsbadge + Kategorie- und Unterpunkt-Titel + wrappender Kommentartext (Paragraph mit natürlichem Zeilenumbruch). Fluss über weitere Seiten wenn nötig.
    - Filename `Fahrkontrolle_{LastName}_{FirstName}.pdf` (Sonderzeichen bereinigt).
  - **Frontend PDF-Button**: In `FahrkontrolleTab`-Toolbar neben „+ Neue Lektion". Ausgegraut solange 0 Lektionen, aktiv ab 1 Lektion. Löst Blob-Download via Axios `responseType: "blob"` aus. testid `fahrkontrolle-export-pdf`.
  - **Backend-Tests**: `test_iteration27_fahrkontrolle_pdf.py` (3 Tests) + `test_iteration27_pdf_extra.py` (4 pypdf-basierte Tests). 20/20 grün inkl. Iteration-26-Regression.
  - **Frontend-Testing (Playwright)**: 15/15 Flows verifiziert – Login → Student öffnen → PDF-Button disabled/enabled State → Autosave → Fertig / X / Overlay-Klick / Leeren-Button → Kommentar bleibt bei Wiederöffnen → Datei-Download funktional.
- ✅ **Iteration 29 (09.02.2026) — PHASE 3: 4 Sub-Tabs mit echter Funktionalität + Aktivitäts-Feed (DONE, 32/32 Backend + Frontend 100%):**
  - **Neue Backend-Router (3)**: `student_invoices.py` (CRUD Rechnungen mit Status open|paid|cancelled), `student_documents.py` (Multipart-Upload/List/Delete, Kategorien permit/id/contract/invoice/other/misc, nutzt Emergent Object Storage), `student_activities.py` (Read-only Feed).
  - **Neue Modelle**: `StudentInvoice(Create|Patch)`, `StudentDocument`, `StudentActivity` in `models/schemas.py`.
  - **Activity-Logger `core/activity.py`**: Fire-and-forget Helper — swallowt Exceptions, damit Business-Actions nie an Log-Fails scheitern. Kinds: student.create/update, lesson.create/update/delete, assessment.upsert, invoice.create/update/delete, document.upload/delete.
  - **Instrumentierung**: Alle existierenden Endpunkte (`students.py`, `fahrkontrolle.py`) schreiben jetzt automatisch Activities. Kaskade beim `DELETE /students/{id}` erweitert um invoices/documents/activities/lessons/assessments.
  - **4 Frontend-Tabs (ersetzen alte Placeholder)**:
    - **`LessonsTab.jsx`** — Flache Lektions-Liste, L{n} Badge, Datum DD/MM/YYYY, Dauer/Strecken/Bewertungen-Counter, Inline-Autosave, Delete mit Confirm.
    - **`InvoicesTab.jsx`** — CRUD-Formular oben + Row-Liste mit Inline-Autosave (Nummer, Datum, Betrag CHF, Notiz), Status-Pill mit 3-State-Cycling (Offen→Bezahlt→Storniert→Offen), Summen-Header (Total, offen, bezahlt) in `de-CH`/CHF.
    - **`ActivitiesTab.jsx`** — Chronologische Timeline mit Icon + farbigem Label + „vor 5 min"-Formatierung + Actor-Email. Empty-State „Noch keine Aktivitäten".
    - **`DocumentsTab.jsx`** — Multipart-Upload (Kategorie-Dropdown, Label-Input, „Datei wählen"-Button für PDF/JPG/PNG/WebP/GIF), Kategoriebasierte Gruppierung, Image-Thumbnails, PDF-Badge mit „Öffnen"-Link, Delete mit Confirm.
  - **`AdminStudentDetail.jsx` aufgeräumt**: `PlaceholderTab` gelöscht, 4 neue Tab-Komponenten importiert und verdrahtet.
  - **Backend-Hardening**: `core/storage.py` mappt jetzt Upstream 5xx vom Emergent Object Storage auf **HTTP 502 mit deutscher Fehlermeldung** („Speicher aktuell nicht erreichbar, bitte erneut versuchen.") — verhindert nackte 500er beim Client.
  - **Tests**: `test_iteration29_subtabs.py` mit 6 pytest-Blöcken (Invoice-CRUD, Auth, Document-Upload, Activity-Feed-Autopopulation, 401/404 Guards). 32/32 gesamt grün inkl. gesamte Iteration-26–28 Regression.
  - **Verifiziert live**: Rechnung R-2026-001 CHF 320.50 erstellt → Activity-Feed zeigt „Rechnung R-2026-001 erstellt (CHF 320.50) vor 5 min · admin@saferide.ch". Status-Cycle Offen→Bezahlt→Storniert funktioniert. Delete cleanup atomisch.
- ✅ **Iteration 30 (09.02.2026) — PHASE 4: PDF-Fixes + Rechnungsmodul-Umbau + Fahrschul-Settings (DONE):**
  - **PDF Fahrkontrolle-Matrix Titelfelder lesbar**: Category-Header-Zeilen jetzt mit fixem `cat_row_h=5.5mm` und Font 10pt bold + Coral-Akzentstreifen links — vorher waren die weißen Titel auf dunklem Grund kaum lesbar. Vertikal zentrierte Text-Baseline (32 % vom Row-Bottom). Alle 6 Kategorien passen nun sauber auf Seite 1 (Fahrkontrolle-A4-Landscape) inkl. QR-Code — verifiziert via `pdftoppm`-Screenshot.
  - **QR-Code 18mm → 14mm** verkleinert um Platz für die Matrix zu schaffen.
  - **Diagramm auf Seite 2**: Neuer `_draw_progress_chart` Helper zeichnet 6 horizontale Balken pro Kategorie mit Farbcode (Rot < 30 / Gelb < 60 / Coral < 80 / Grün ≥ 80) plus Gesamt-% rechts oben. Journal folgt darunter mit Empty-State "Noch keine Kommentare erfasst" wenn null Kommentare.
  - **Rechnungsmodul komplett neu**:
    - Model: `lesson_date`, `duration_min`, `price_chf`, `note`, `payment_method` (bar|rechnung|kreditkarte|twint), `status` (open|paid|cancelled). Rechnungsnr. **RE-2026-0001** systemgeneriert via atomarem MongoDB-Counter `invoice_counters` (year-reset).
    - Neuer Endpoint `GET /api/students/{sid}/invoices/{iid}.pdf` — schlanke Swiss B2B Rechnung (A4 portrait, Sender-Header + Empfänger + Titel + Metadata-Grid + Positions-Tabelle + Totale mit MWST + Fusszeile mit Bank/IBAN).
    - Global-Endpoint `GET /api/accounting/invoices` (mit Student-Name-Enrichment).
    - Frontend `InvoicesTab.jsx` komplett neu: neue Felder + Zahlungsweise-Dropdown + PDF-Download-Button pro Zeile + Auto-Sum-Header.
  - **Business-Settings-CMS** (Singleton-Doc `id="default"` in Collection `business_settings`):
    - Model `BusinessSettings` mit business_name, address_line1/2, zip, city, country, phone, email, website, iban, bank, bic, account_holder, mwst_number, mwst_rate, invoice_prefix, invoice_footer_note.
    - Endpoints `GET/PATCH /api/settings/business` — GET seedet die Row wenn nicht vorhanden (kein 404 im UI).
    - Neue Admin-Tab **„Fahrschul-Daten"** (`BusinessSettingsManager.jsx`) mit 4 Sektionen (Firma/Adresse, Kontakt, Bank/IBAN, MWST/Rechnungs-Einstellungen), autospeichernd onBlur, gelbe Info-Box.
    - Default-Werte für Fahrschule Safe Ride: „Fahrschule Safe Ride by Nadine Stäubli · Schnabelsberg 8836 Benau · 079 585 00 85 · www.saferide.ch · IBAN folgt · Bank folgt · BIC folgt · MWST-Nr. leer (nicht MWST-pflichtig) · MWST-Satz 0 %".
  - **Tests**: `test_iteration29_subtabs.py` erweitert auf 10/10 grün inkl. neuer Invoice-PDF-Test + Business-Settings-Singleton-Test + Accounting-Endpoint-Test.
- ✅ **Iteration 31 (09.02.2026) — Buchhaltung + Ausgaben + Kontenplan + Erfolgsrechnung (DONE, 22/22 Backend + Frontend 100 % grün):**
  - **Neuer Top-Level Admin-Tab „Buchhaltung"** (`AccountingPage.jsx`) mit 5 Sub-Tabs:
    - **Übersicht**: 4 KPI-Kacheln (Umsatz gesamt, Bezahlt, Offen, Ausgaben) + große Gewinn/Verlust-Kachel + 3 Quick-Actions. Year-Selector oben rechts.
    - **Rechnungen**: Globale Liste über alle Schüler mit Status-Filter (Alle/Offen/Bezahlt/Storniert), Schüler-Name enriched (n+1-frei), sortiert nach Datum desc.
    - **Ausgaben**: Formular (Datum, Betrag, Bezeichnung, Konto-Dropdown, Beleg-Upload JPG/PDF), Gruppierung nach Monat mit Monatstotalen, Inline-Autosave, Delete mit Confirm.
    - **Kontenplan**: Auto-Seed 13 KMU-Konten (4 Ertrag 3200-3400, 9 Aufwand 4000-6800), zweispaltiges Layout, Inline-Bearbeitung, neue Konten anlegen, Delete refused wenn referenziert.
    - **Erfolgsrechnung**: 3 Jahres-KPIs (Ertrag/Aufwand/Gewinn) + 12-Monats-Tabelle mit tfoot Jahres-Total + Aufteilung nach Konto.
  - **Backend `accounting.py`**: 8 Endpunkte für Konten CRUD, Ausgaben CRUD + Filter (year/month/account_id), Beleg-Upload (Multipart), Summary, Income-Statement (`/api/accounting/income-statement/{year}`).
  - **Neue Modelle**: `Account`, `AccountPatch`, `Expense(Create|Patch)`, Konstanten `ACCOUNT_TYPES=["ertrag","aufwand"]`.
  - **Kaskaden-Schutz**: Konto kann nicht gelöscht werden solange es in Ausgaben referenziert wird (HTTP 400 mit deutscher Meldung).
  - **Erfolgsrechnung-Logik**: Erträge kommen aus BEZAHLTEN Rechnungen (`status='paid'`), standardmässig gebucht auf Konto 3200 („Erlöse Fahrstunden"); Aufwände nach individueller Konto-Zuordnung.
  - **Frontend Deep-Link-Fix** (Post-Testing): `AdminStudentDetail` liest jetzt den `?tab=…` Query-Param beim ersten Rendern → z. B. `/admin/students/{id}?tab=invoices` öffnet direkt Rechnungen-Sub-Tab.
  - **Test-Update**: `test_iteration27_pdf_extra::test_pdf_single_page_when_no_comments` → `test_pdf_always_has_chart_page` (jetzt 2 Seiten erwartet — Chart-Seite ist immer da).
  - **Tests**: `test_iteration30_31_accounting.py` 8/8 + Iteration-27-Fix 5/5 grün. Gesamt-Regression: 34/34.
  - **Nächste Iteration (Iteration 32)**: falls User wünscht — PDF-Export für Buchhaltung (Excel/CSV), oder KI-Assistent (Phase 4).
- P2: CSV-Export für Admin-Tabs (VKU-Anmeldungen, Kontaktanfragen, Buchungen).
- P2: Stripe-Integration für Pakete/Gutscheine (Online-Zahlung, vom User bereits einmal deferred).
- P3: Rich-Text-Toolbar im Inline-Editor (aktuell nur Plain-Text via contentEditable).

- ✅ **Iteration 32 (09.02.2026) — Invoice-PDF-Redesign + Logo-Upload + Monatsjournal + DB-Backup (DONE, smoke-tested only):**
  - **Invoice-PDF neu**: Coral-Titel entfernt (schwarze Schrift), Logo prominent oben rechts, Empfängerblock mit mehr Whitespace, kompaktere Metadata-Grid, freundlicher Footer mit Bankdaten.
  - **Logo-Upload**: `POST /api/settings/business/logo` (Multipart PNG/JPG ≤ 2 MB) speichert nach `/api/files/…` und setzt `business_settings.logo_url`. `DELETE /api/settings/business/logo` setzt zurück auf Default-Asset `/api/assets/logo/default`.
  - **Monatsjournal PDF**: `GET /api/accounting/monthly/{year}/{month}/pdf` liefert kombiniertes Monats-Journal (Einnahmen + Ausgaben chronologisch mit Zwischensummen + Nettogewinn).
  - **Erfolgsrechnung PDF**: `GET /api/accounting/income-statement/{year}/pdf` liefert Jahres-Erfolgsrechnung mit 12-Monats-Tabelle und Konto-Aufteilung.
  - **DB-Backup**: `GET /api/backup/mongo` liefert gzip-komprimierten Dump (alle Collections, ex `runtime_state`). `GET /api/backup/scripts` gibt 3 Skripte (Windows-Batch, Mac-Bash, Linux-Bash) für automatisches Herunterladen des Backups vom lokalen PC.
  - **Business-Settings-Refactor**: `business_settings.py` gesplittet in `router` (Firma/Adresse/MWST) + `assets_router` (Logo-Upload).

- ✅ **Iteration 34 (09.02.2026) — Mobile-Admin + Datensicherung als eigener Tab (DONE, 9/9 Backend + Frontend 100 % via testing_agent_v3_fork auf iPhone 390×844 / iPad 768×1024 / Desktop 1920):**
  - **Mobile-Bug behoben**: Nach Login-Redirect ging es auf `/` (Startseite) — auf Mobile war der „Verwaltung"-Link in der AdminToolbar zusätzlich mit `hidden md:inline-flex` unsichtbar → man kam nie in die Verwaltung rein. Fix in `AdminLogin.jsx`: `Navigate to="/admin"` + `nav('/admin')`. Fix in `AdminToolbar.jsx`: Link jetzt auf allen Breakpoints sichtbar (Icon-only auf Mobile).
  - **Mobile-Sidebar → Off-Canvas-Drawer**: `AdminDashboard.jsx` komplett überarbeitet — auf `<lg` (1024 px) neues Layout mit sticky Header + Burger-Button + Sub-Header „aktueller Tab · Bereich wechseln" + Off-Canvas-Drawer (`data-testid=admin-drawer`). Body-Scroll wird während offenem Drawer via `document.body.style.overflow = 'hidden'` gesperrt. Drawer schliesst automatisch bei Tab-Wechsel via useEffect.
  - **Neuer Tab „Datensicherung"** (`data-testid=admin-tab-backup`, HardDriveDownload-Icon): eigene `BackupManager.jsx` Komponente mit KPI-Cards (Datensätze + Sammlungen), großem „Jetzt herunterladen"-Button und aufklappbarem „Tägliche Auto-Sicherung"-Bereich mit OS-Auto-Detection (`navigator.platform`) + 3 Tabs Windows/macOS/Linux + Kopieren-Button. Extrahiert aus `BusinessSettingsManager.jsx` — Backup ist jetzt SOFORT auffindbar in der Tab-Navigation.
  - **iOS-Touch-Target**: „Verwaltung"-Toolbar-Link auf 44 px angehoben (Cosmetic, war 29 px auf Mobile).
  - Backend-Änderungen: KEINE. Alle Backup-Endpoints (`/api/backup/status`, `/api/backup/mongo`, `/api/backup/scripts`) sind unverändert.

- ✅ **Iteration 33 (09.02.2026) — Benutzerverwaltung + SMTP-Rechnungsversand (DONE, 21/21 Backend + Frontend 100 % grün via testing_agent_v3_fork):**
  - **Benutzerverwaltung** — Neuer Admin-Tab „Benutzer" (`/admin?tab=users`):
    - Backend `routers/users.py` – `GET /api/users`, `POST /api/users`, `PATCH /api/users/{id}`, `DELETE /api/users/{id}`. bcrypt via bestehender `core.security.hash_password`. Unique-Index auf `email` (bereits durch `seeds/startup.py` seeded).
    - Zwei Safeguards: eigenen Account nicht löschbar (HTTP 400 „Du kannst deinen eigenen Account nicht löschen."), letzter Benutzer nicht löschbar (HTTP 400 „Der letzte Benutzer kann nicht gelöscht werden.").
    - Frontend `UsersManager.jsx` – Create-Formular (Name/E-Mail/Passwort ≥ 6 Zeichen), Row-Liste mit Autosave onBlur (Name + E-Mail), Passwort neu setzen pro Zeile, „DU"-Badge + disabled Trash-Button auf eigenem Account. Duplicate-E-Mail → HTTP 409 mit Toast.
  - **E-Mail-Versand für Rechnungen (SMTP)**:
    - `models/schemas.py` erweitert `BusinessSettings`/`BusinessSettingsPatch` um `smtp_host`, `smtp_port` (587), `smtp_username`, `smtp_password`, `smtp_from_email`, `smtp_from_name`, `smtp_use_tls` (True), `email_subject_template` und `email_body_template` (mit Platzhaltern `{first_name}`, `{number}`, `{total}`, `{business_name}`, `{lesson_date}`).
    - Backend `routers/invoice_email.py` – `POST /api/students/{sid}/invoices/{iid}/email` sendet die konfigurierte Rechnung als PDF-Anhang via `smtplib.SMTP` (Port 465 → SSL, 587 → STARTTLS). `POST /api/settings/business/smtp/test` prüft nur Verbindung + Auth (kein Send).
    - SMTP-Fehler geben **HTTP 400** zurück (nicht 502), damit die deutsche Fehlermeldung nicht vom Cloudflare-CDN durch generisches HTML ersetzt wird.
    - Frontend `BusinessSettingsManager.jsx` – neue `SmtpSection` (unter DB-Backup): 7 SMTP-Felder + STARTTLS-Checkbox + Betreff-/Body-Templates, alle autospeichernd onBlur. „Verbindung testen"-Button ist disabled ohne Host.
    - Frontend `InvoicesTab.jsx` – neuer Coral-Button „E-Mail" pro Rechnung, öffnet `prompt()` mit Schüler-E-Mail vorbelegt, sendet PDF-Anhang. Zeigt Loader während Request und Toast auf Erfolg/Fehler.
  - **Tests**: `/app/backend/tests/test_iteration32_33.py` (21/21 grün) deckt Benutzer-CRUD-Roundtrip inkl. Login mit neuer Passwort-Hash, Self-Delete-Guard, Last-User-Guard, SMTP-Config-PATCH, SMTP-Test-400, Invoice-Email-400-ohne-SMTP, Logo-Upload/Reset, Invoice-PDF-Download, Accounting-PDF-Exports und Backup-Endpoints ab.

## Test Credentials (aktuell)
admin@saferide.ch / SafeRide2026!  (siehe `/app/memory/test_credentials.md`)

- ✅ **Iteration 37 (10.02.2026) — Mobile-Fixes iOS-Zoom + Buchhaltung-Kacheln + Ausgaben-Zeile (DONE, 7/7 Frontend via testing_agent_v3_fork, 100%):**
  - **iOS-Zoom-Prevention (global)**: `index.css` neue @media-Regel `@media (max-width: 640px) input:not([type='checkbox']):not([type='radio']):not([type='range']), select, textarea { font-size: 16px !important; }` – Safari auf iPhone zoomt beim Fokus nicht mehr automatisch rein. Betrifft alle Formulare (Login, Fahrkontrolle-Popup, Buchhaltung, Kalender).
  - **Rating-Popup Layout**: Umbau zu `flex flex-col` + `max-h-[92dvh]/85vh`, Header + Footer `shrink-0`, Content `flex-1 overflow-y-auto`. „Fertig"-Button (data-testid=rating-popup-done) bleibt bei geöffneter iOS-Tastatur sichtbar. `env(safe-area-inset-bottom)` als Padding für iPhone-Home-Indikator. Textarea reduziert auf rows=3.
  - **Buchhaltung KPI-Karten Mobile-Schrift**: `text-3xl → text-xl md:text-3xl` (Betrag) + `text-5xl → text-3xl md:text-5xl` (Gewinn/Verlust) + `p-5 → p-4 md:p-5`. Verifiziert: alle Beträge passen sauber in die 173px breite Karten-Zelle auf 390px-Viewport.
  - **Ausgaben-Zeile Mobile-Layout**: `grid-cols-1 md:grid-cols-[110px_130px_1fr_180px_80px_44px]` → `p-3 md:grid md:grid-cols-[...]` + Mobile-Stack: Datum + Betrag in einer Zeile (justify-between), Bezeichnung eigene Zeile, Konto-Select eigene Zeile, Beleg + Trash in einer Zeile. Kein Feld sprengt mehr die Card-Breite.

- ✅ **Iteration 38 (10.02.2026) — Fahrkontrolle: Kamera-Aufnahme im Rating-Popup (DONE, 8/8 Backend + Frontend 100 % via testing_agent_v3_fork, textarea Y-Position identisch mit/ohne Fotos):**
  - **Backend**: `Assessment.photo_urls: List[str]` neu im Model. Neue Endpoints in `fahrkontrolle.py`:
    - `POST /api/fahrkontrolle/students/{sid}/assessments/photo?subitem_id=X&lesson_id=Y` – multipart upload (PNG/JPG/WebP/GIF, max 10 MB), append zum photo_urls-Array. 413 bei zu grossem File, 400 bei Nicht-Bild-Content-Type. Erstellt leere Assessment-Row falls noch keine da.
    - `DELETE /api/fahrkontrolle/students/{sid}/assessments/photo?subitem_id=X&lesson_id=Y&url=Z` – entfernt URL aus photo_urls. Löscht die Row komplett wenn value + comment + photo_urls alle leer sind.
  - **Backend Upsert-Fix**: `PUT /assessments` lädt existing ZUERST und preserviert photo_urls beim Setzen von value+comment. Delete-Check berücksichtigt jetzt photo_urls – Row wird NICHT gelöscht wenn nur value/comment leer aber Fotos vorhanden sind.
  - **Frontend RatingPopup**: Neue Props `photoUrls`, `onPhotoUpload`, `onPhotoDelete`. Kamera-Icon (Lucide `Camera`, 14 px) sitzt inline im `flex justify-between` der Label-Zeile → **kein zusätzlicher vertikaler Space** wenn keine Fotos. `<input type="file" accept="image/*" capture="environment" />` versteckt → auf iOS öffnet direkt die Kamera-App.
  - **Frontend Thumbnails**: `grid-cols-4 aspect-square` NUR conditional gerendert wenn `photoUrls.length > 0`. Klick auf `<X>`-Overlay auf Thumbnail triggert `window.confirm` + DELETE-Request.
  - **Frontend FahrkontrolleTab**: `uploadPhoto(file)` → multipart POST, `deletePhoto(url)` → DELETE mit URL-Param. Beide setzen `setAssessments` mit dem returned Assessment. Delete räumt lokalen State auf wenn Zelle komplett leer.
  - **Layout-Garantie verifiziert**: Testing Agent bestätigt `textarea.bounding_box().y = 592.5 px` sowohl vor Upload als auch nach Delete – die Optik verschiebt sich NICHT wenn keine Fotos da sind (User-Anforderung erfüllt).

- ✅ **Iteration 39 (10.02.2026) — Hetzner S3 Storage-Migration + Fahrkontrolle-PDF mit Fotos (DONE, 20/20 Backend via testing_agent_v3_fork, 100 %):**
  - **Hetzner S3 als primärer Speicher**: `/app/backend/core/storage.py` KOMPLETT neu geschrieben. Nutzt `boto3` mit `endpoint_url=https://fsn1.your-objectstorage.com`, `signature_version="s3v4"`, `addressing_style="path"`. Bucket `saferide` in Falkenstein (Deutschland). Alle `put_object()`-Calls landen jetzt in Hetzner mit `CacheControl="public, max-age=31536000, immutable"` für optimale Delivery.
  - **Legacy-Fallback**: `get_object()` versucht ZUERST Hetzner. Bei `NoSuchKey` → transparenter Fallback auf alten Emergent-Objstore (bestehende Dateien in `db.files` bleiben abrufbar). Andere `ClientError` → 502.
  - **Betroffene Endpoints** (alle unverändert im Code, nur Storage-Backend anders): `/api/upload`, `/api/settings/business/logo`, `/api/vku/permit-upload`, `/api/accounting/expenses/upload-receipt`, `/api/students/{id}/documents`, `/api/fahrkontrolle/students/{sid}/assessments/photo`. Alle verifiziert: md5-identischer Roundtrip.
  - **Env-Vars**: `S3_ENDPOINT_URL`, `S3_REGION=eu-central`, `S3_BUCKET=saferide`, `S3_ACCESS_KEY`, `S3_SECRET_KEY` in `/app/backend/.env`.
  - **Fahrkontrolle-PDF mit Foto-Thumbnails**: `routers/fahrkontrolle_pdf.py` – Journal-Filter erweitert (Zellen mit `photo_urls != []` erscheinen auch ohne Kommentar). Neue Helper `_load_photo(url, cache)` mit **request-lokalem Cache** (kein Memory-Leak). Bis zu 4 Thumbnails à 25×25 mm werden pro Rating-Zelle unter dem Kommentar mit `c.drawImage()` gerendert. Bei Seitenumbruch wird Badge + Titel + Kommentar auf der neuen Seite re-rendered.
  - **Delete-Konsistenz**: `DELETE /api/fahrkontrolle/.../assessments/photo` entfernt URL aus DB, aber löscht das Bucket-Objekt bewusst NICHT (Safety – falls andere Referenzen existieren). Orphan-Cleanup als späterer Backlog.

- ✅ **Iteration 40 (10.02.2026) — Footer-Reorg + PDF-Rechnungs-Archiv + Warum-Section Redesign + Persönlich-Text kürzer + Tachos gegen Hunde-Foto ersetzt (DONE, 12/12 Backend + 4/4 Frontend Visual Checks via testing_agent_v3_fork, 100 %):**
  - **PDF-Rechnungs-Archiv (Hetzner S3)**: Beim ersten `GET /api/students/{sid}/invoices/{iid}.pdf` wird das PDF unter `saferide/invoices/{number}-{iid}.pdf` in Hetzner archiviert. Invoice-Row bekommt `archive_path`, `archive_url`, `archived_at`. Zweiter Aufruf streamt byte-identisch aus dem Archiv (schneller, kein Rebuild). `?force=true` regeneriert und archiviert neu. Bei fehlender Archive-Datei → automatisches Bereinigen der Stale-Felder + Rebuild. `PATCH /api/students/{sid}/invoices/{iid}` invalidiert das Archiv bei jeder Field-Änderung ausser `status`/`payment_method` (Snapshot bleibt bei reiner Status-Änderung stabil).
  - **Frontend Archiv-Icon** (`invoice-archive-{id}`): Lucide `Archive` Icon rechts vom PDF-Button erscheint nur wenn `inv.archive_url` gesetzt ist. Klick öffnet die Hetzner-URL in neuem Tab (`target=_blank`).
  - **StudentInvoice-Schema**: um `archive_path`, `archive_url`, `archived_at` (alle default `""`) erweitert.
  - **Footer**: CMS-Login-Link wandert von rechts nach LINKS (`order-2 md:order-1`) neben das Copyright – auf Tablet nicht mehr durch den WhatsApp-FAB verdeckt. Impressum + Datenschutz bleiben rechts.
  - **Warum-Safe-Ride-Section**: (1) neuer Hintergrund `bg-coral-strong` (Gradient `#ff9c7a → #f56a4d → #dc4a30`, kräftiger Coral-Ton) statt hellem Sunset. (2) Mental-Coaching-Pillar (index 1 in ACCENTS-Array) hat kein dunkles `bg`/`fg` mehr → weiss wie die anderen 5 Boxen.
  - **Persönlich-Text kürzer**: DB `site_content.why_safe_ride.pillars[wp1].body_de/en` von ~640 auf 134/135 Zeichen gekürzt – „Ich bin Nadine – keine anonyme Fahrschule, keine Lehrer-Rotation. Persönliche Begleitung von der ersten Lektion bis zum Führerausweis.". Boxen jetzt deutlich niedriger + einheitlich hoch.
  - **About-Section – Tachos durch Hunde-Foto ersetzt**: 3 Speedo-Tachos (`about-speedo-0/1/2`) komplett aus dem DOM entfernt. Stattdessen wird das existierende `about.dog_photo_url` als kompaktes 180–220 px-Bild direkt unter dem Nadine-Foto gezeigt. Sektion ist deutlich kompakter. Der duplizierte untere Hunde-Slot entfernt.

## Offene Punkte / Backlog
- 💳 **Stripe-Integration** für Pakete/Gutscheine (P2).
- 📥 **CSV-Export für Admin-Tabs** — VKU/Kontakt/Buchungen (P2).
- 🗜️ **ZIP-Export aller Rechnungs-Snapshots** für Steuererklärung (P3).

- ✅ **Iteration 54 (15.07.2026) — GPS-Tracker MVP (Web-only) + Webmail Mobile-Responsive (DONE, 4/4 pytest + Screenshots verifiziert):**
  - **Backend `/api/gps/tracks`** (`routers/gps.py`, neu): CRUD-Endpoints für GPS-Aufzeichnungen. POST /tracks (start), POST /tracks/{id}/points (batch), PATCH /tracks/{id} (stop/edit), GET /tracks (?student_id), GET /tracks/{id} (with points), DELETE /tracks/{id}. Portal-Router `/portal/gps/tracks` scoped auf eigene Schülertracks (nur beendete). Haversine-Distanzberechnung + Dauer-Aggregation serverseitig.
  - **Frontend Admin-Tab „GPS-Tracker"** (`GpsTrackerModule.jsx`, neu): Schüler-Select (optional) + Notiz + „Aufzeichnen"-Button. Nach Klick: `navigator.geolocation.watchPosition` mit Jitter-Filter (< 4m ignoriert), 4s-Batching an Backend, Live-Stats (Distanz, Punkte, letzter Timestamp), Stopp-Button. Liste aller Fahrten mit Distanz/Dauer/Datum, Klick öffnet Leaflet-Karte mit Polyline + Start/Ende-Marker.
  - **Frontend Portal** (`PortalDashboard.jsx`): Neue Sektion „Deine Fahrten" mit gleichen Karten (nur eigene, nur beendete). Reuse der `TrackDetailPanel`-Komponente. Erscheint nur wenn mind. 1 Track vorhanden.
  - **Webmail Mobile-Optimierung** (`Webmail.jsx`): Ordner-Sidebar wird auf Mobile zu einem horizontalen Chip-Streifen mit Pill-Buttons und horizontalem Scroll (statt vertikaler Kolonne). Höhe passt sich an (`h-auto lg:h-[calc(100vh-260px)]` + `min-h-[500px]`). Message-List und Reader haben je `min-h-[420px]` auf Mobile für bessere Touch-Ergonomie. Drag&Drop-Tipp auf Mobile ausgeblendet (Touch kann kein Drag). Compose-Modal war bereits fullscreen-optimiert (max-h-[92dvh], items-end sm:items-center).
  - **Neue Sidebar-Menupunkte**: „GPS-Tracker" (Route-Icon) zwischen Dateien und Datensicherung.
  - **Library**: `leaflet@1.9.4` + `react-leaflet@4.2.1` via yarn add — verwendet OpenStreetMap-Tiles (kostenlos, kein API-Key).
  - **Tests**: `/app/backend/tests/test_iteration54_gps.py` (4 Tests) → 4/4 grün. Screenshots bestätigen Admin-GPS-Tab und Mobile-Webmail-Layout.

- ✅ **Iteration 53 (14.07.2026) — Standort-Bilder Snap-back-Fix + Broadcast (DONE, 6/6 pytest):**
  - Bug entfernt in `startup.py`: die „one-time-fix"-Seed-Zeile überschrieb bei JEDEM Deploy Unsplash-URLs. Deine Admin-Edits blieben nicht permanent.
  - Frontend `LocationPage.jsx`: `allLocs` refetcht jetzt bei jedem `slug`-Wechsel (`[slug]` deps).
  - `OtherLocationsSection.jsx`: `localOverrides`-State entfernt, aktualisiert stattdessen den geteilten `allLocs`-Array über neue `onAllLocationsChange`-Prop → Änderungen persistieren SPA-übergreifend.
  - Neuer Endpoint `POST /api/locations/{slug}/broadcast-field` — kopiert ein beliebiges Feld einer Location auf ALLE anderen (Block-List für slug/id/_id).
  - `EditableImage.jsx` + `LocHero.jsx`: Zweiter „Auf alle Standorte"-Button im Hover-Overlay (Edit-Mode) mit Confirm-Dialog.

- ✅ **Iteration 52 (14.07.2026) — Kategorien für Admin-Dateien (DONE, 11/11 pytest + Frontend Screenshot verifiziert):**
  - **Backend `/api/documents/categories`**: `GET` liefert `[{name, count}]` gemergt aus Default-Set (`Verträge, Steuer, Versicherung, Buchhaltung, Allgemein`), User-angelegten Kategorien (`admin_document_categories`-Collection) und aggregierten `admin_documents.category`-Werten. `POST /categories` legt eine leere Kategorie an (Trim + Max 60 Zeichen). `DELETE /categories/{name}` löscht nur wenn Kategorie leer (sonst HTTP 400 mit deutscher Meldung).
  - **Backend Upload/PATCH**: `category` als optionales Form-Feld beim Upload + Optional-Feld im Patch-Model. `GET /documents?category=X` filtert exakt (leerer String = „Ohne Kategorie").
  - **Frontend `DocumentsManager.jsx`**: Neue `CategorySidebar`-Komponente links (auf md-viewport) mit „Alle"-Eintrag oben, Default- + custom-Kategorien alphabetisch, Zähler rechts, „Ohne Kategorie"-Eintrag bei leeren Kategorien, `+ Kategorie hinzufügen`-Button (prompt-basiert), X-Button pro leerer Kategorie zum Entfernen (auf Hover). Aktive Kategorie orange hinterlegt.
  - **Frontend Upload-Modal**: Zusätzliches Kategorie-Feld mit `<datalist>`-Autocomplete aus existierenden Kategorien. Wenn ein Kategorie-Filter aktiv ist, wird sie im Upload-Modal vorbelegt. Frei wählbar für neue Kategorien.
  - **Frontend Inline-Edit-Form**: `category`-Input mit gleichem Autocomplete beim Bearbeiten. Reload der Kategorien-Liste nach jedem Upload/PATCH/DELETE.
  - **Tests**: `/app/backend/tests/test_iteration52_categories.py` (5 Tests) → 5/5 grün. Screenshot bestätigt Sidebar mit allen 5 Default-Kategorien und Zählern.

- ✅ **Iteration 51 (14.07.2026) — Split-AGB pro Empfänger + Admin-Dateiablage (DONE, 100 % via testing_agent_v3_fork iteration_51.json + 23+ pytest):**
  - **Backend AGB-Split** (`schemas.py` + `terms.py`): `Student` erweitert um `agb_student_sent_at/_confirmed_at/_confirmed_version` + `agb_guardian_sent_at/_confirmed_at/_confirmed_version`. Legacy-Felder `agb_sent_at`/`agb_confirmed_at` werden bei student-Sends weiterhin gemirrort. `POST /api/terms/send/{sid}?target=student|guardian` (default student) rotiert getrennte Tokens; `GET /api/terms/confirm/validate?token=` liefert `target` + `recipient_label`; `POST /api/terms/confirm` setzt nur den passenden Zweig. `POST target=guardian` ohne `guardian_email` → HTTP 400.
  - **Backend Admin-Dateiablage** (`routers/admin_documents.py`, neu): Endpoints `GET /api/documents?q=`, `POST /api/documents` (multipart PDF/JPG, max 20 MB), `PATCH /api/documents/{id}` (title/note), `DELETE /api/documents/{id}`. Blobs landen auf Hetzner S3 unter `saferide/admin-documents/{uuid}.{ext}`. Suche via case-insensitive regex über title+note+original_filename (mit Regex-Escape). Best-effort Blob-Cleanup bei DELETE.
  - **Frontend TermsManager** (`TermsManager.jsx`): Jede Schülerzeile hat zwei `RecipientRow`-Komponenten nebeneinander (Schüler:in + Erziehungsberechtigte:r) mit eigener Status-Pill (Bestätigt/Gesendet/Offen) und eigenem Senden-Button (`terms-send-{sid}-student`/`-guardian`). Statistik-Chips zählen kombiniert.
  - **Frontend Student-Detail Übersicht** (`AdminStudentDetail.jsx`): Neue `AgbSection` (`student-agb-section`) unter dem Master-Data-Grid mit zwei Rows und zwei Buttons (`student-agb-send-student` + `student-agb-send-guardian`). Auto-Refresh via `load()` nach Send.
  - **Frontend Dateien-Modul** (`components/admin/DocumentsManager.jsx`, neu): Header mit Suchfeld + „+ Neue Datei"-Button. Upload-Modal mit Titel + Bemerkung + PDF/JPG-Picker + Client-side Type/Size-Guard. Liste zeigt Icon (PDF/JPG), Titel, Bemerkung, Datum, Grösse, Uploader. Inline-Edit (Title+Note), Download-Link, Löschen mit Confirm. Neuer Sidebar-Eintrag „Dateien" (FolderOpen-Icon) zwischen AGB und Datensicherung (`admin-tab-documents`).
  - **Tests**: `/app/backend/tests/test_iteration51_split_agb_documents.py` (7 Tests) + `/app/backend/tests/test_iteration51_extra.py` (5 Tests, vom Testing-Agent erstellt für tiefere Coverage) → 11/11 grün. Frontend E2E via `testing_agent_v3_fork` bestätigt kompletten CRUD-Flow für Documents (Upload PDF → Liste → Suche → Bearbeiten → Löschen) und Split-AGB (beide Send-Buttons in TermsManager + AdminStudentDetail → Toast + Timestamps korrekt gesetzt).

- ✅ **Iteration 50 (13.07.2026) — DIREKT-Rechnungen + Rechnungs-Erstellung aus Buchhaltung + Webmail Drag&Drop/Rechtsklick + AGB-Erweiterungen (DONE, 100 % via testing_agent_v3_fork iteration_50.json + 17/17 pytest):**
  - **Backend `is_direct` Feld** — `StudentInvoiceCreate` erweitert um `is_direct: bool = False`. `list_all_invoices` akzeptiert `direct: Optional[bool]` Query-Param: ohne oder `false` → nur Standard-Rechnungen (`$ne: True`, inkl. Legacy-Dokumente ohne Feld), `true` → nur DIREKT. Aggregations-Endpoints (`/summary`, `/monthly/{y}/{m}`, `/income-statement/{y}`) filtern DIREKT-Rechnungen aus Revenue + Journal aus.
  - **Backend Guardian-Felder** — `StudentCreate` um `guardian_name` + `guardian_email` erweitert. `POST /api/terms/send/{sid}` setzt jetzt beide Adressen (Schüler + Erziehungsberechtigte) im `To:`-Header und passt die Anrede an.
  - **Backend Webmail Move** — `POST /api/mail/move` mit RFC 6851 UID MOVE, Fallback auf COPY+STORE+EXPUNGE. Same-folder-Drop → 200 noop.
  - **Frontend Buchhaltung: '+ Neue Rechnung' Modal** (`AccountingPage.jsx`) — `CreateInvoiceModal`-Komponente mit Schüler-Dropdown (alphabetisch sortiert, gefiltert auf `!archived`), Lektionsdatum, Dauer, Preis, Zahlungsweise-Select, Status-Select, Bemerkung, DIREKT-Checkbox (Default-Zustand abhängig vom aktiven Tab). Alle Felder mit `data-testid`.
  - **Frontend Buchhaltung: neuer SUBTAB 'DIREKT'** (`accounting-subtab-direct`) rechts von Erfolgsrechnung. Zeigt orange-hinterlegten Info-Banner + Rechnungsliste (nur `is_direct=true`) + eigenen '+ Neue Rechnung'-Button mit CheckBox default CHECKED. DIREKT-Rechnungen erscheinen im Standard-Tab mit `DIREKT`-Badge in einer neuen Spalte (nur wenn `!direct`).
  - **Frontend Schüler-Übersicht: AGB neu senden-Button** (`StudentsManager.jsx`) — kleines Send-Icon (testid `admin-student-send-agb-{sid}`) rechts neben AGB-Badge, nur bei Schülern mit E-Mail. Confirm-Dialog zeigt E-Mail + Guardian-E-Mail an; Toast bei Erfolg oder wenn SMTP nicht konfiguriert (mit Link zur manuellen Weiterleitung); Liste wird nach dem Send neu geladen.
  - **Frontend Webmail Drag & Drop + Rechtsklick-Menü** (`Webmail.jsx`) — Nachrichten sind `draggable`, Ordner sind Drop-Targets mit orangefarbenem Ring beim Hover. Rechtsklick auf Nachricht öffnet Popover mit Ordnerliste („In Ordner verschieben"); ESC oder Klick auf Overlay schliesst. Optimistische UI, Rollback bei Fehler.
  - **Frontend Partner-Bilder größer** (`PartnerPage.jsx`) — Container `w-28 h-28` → `w-40 h-40 md:w-48 md:h-48`, Bild `max-w-[80%] object-contain` → `w-full h-full object-cover`. Bilder füllen jetzt das Rechteck.
  - **Testing**: `/app/backend/tests/test_iteration50_direct_invoices.py` (5 Tests) + `test_iteration50_full.py` (9 Tests, vom testing-agent erstellt) → 17/17 grün. Frontend E2E via `testing_agent_v3_fork` bestätigt: DIREKT-Rechnung erscheint nur im DIREKT-Tab, Standard-Rechnung erscheint nur im Rechnungen-Tab, `revenue_paid` in Summary/Income-Statement zählt DIREKT nicht mit, AGB-Send-Button rotiert Token bei jedem Klick.

- ✅ **Iteration 49 (13.07.2026) — AGB-Editor + öffentliche Bestätigungsseite + Webmail-Client (DONE, Backend 12/12 pytest + Frontend 100 % via testing_agent_v3_fork):**
  - **Backend `/app/backend/routers/terms.py`** — AGB-CRUD (`GET /api/terms` public, `PATCH /api/terms` admin), Versand (`POST /api/terms/send/{sid}` erzeugt Token + Confirm-URL, sendet via SMTP wenn konfiguriert, sonst sent=false), Öffentliche Confirm-Endpoints (`GET /api/terms/confirm/validate?token=`, `POST /api/terms/confirm`), Portal-Route (`POST /api/terms/portal/confirm` via Student-JWT). Token wird nach Confirm konsumiert (via `$unset`).
  - **Backend `/app/backend/routers/mail.py`** — Vollständiger Webmail-Client via IMAP + SMTP. Endpoints: `GET/PATCH /api/mail/config`, `GET /api/mail/folders`, `GET /api/mail/messages`, `GET /api/mail/message`, `POST /api/mail/send`, `POST /api/mail/reply`, `POST /api/mail/mark-read`, `DELETE /api/mail/message`. Gesendete Mails werden best-effort in den IMAP-Sent-Ordner appended. Deutsche Fehlermeldungen wenn IMAP nicht konfiguriert (HTTP 400 „IMAP nicht konfiguriert (Mail → Einstellungen)").
  - **Frontend `/app/frontend/src/pages/AgbConfirm.jsx`** — Public Confirm-Seite unter `/agb/:token`. testids: `agb-confirm-page`, `agb-body`, `agb-confirm-button`, `agb-thanks`, `agb-invalid`, `agb-checking`. Zeigt AGB-Text + „Ich stimme zu"-Button. Bereits verwendete/abgelaufene Tokens → freundliche Fehlerkarte.
  - **Frontend Admin-Tab „Mail"** (`admin-tab-email`) — `MailModule.jsx` mit 2 Sub-Tabs (Posteingang / Einstellungen). `Webmail.jsx` implementiert Ordner-Sidebar + Nachrichtenliste + Message-Viewer + Compose/Reply/Reply-All-Modal. Bei fehlendem IMAP-Config zeigt `webmail-config-error`-Panel mit Hinweis zum Einstellungen-Sub-Tab.
  - **Frontend Admin-Tab „AGB"** (`admin-tab-terms`) — `TermsManager.jsx` mit AGB-Editor (DE + optional EN, Markdown-fähig, autospeichern onBlur) + Schüler-Tabelle mit Status-Badges (Offen/Gesendet/Bestätigt) + „Senden"-Button pro Schüler. Toast „Link erstellt / SMTP nicht konfiguriert" wenn kein SMTP hinterlegt.
  - **Fixes in dieser Session**:
    - `App.js`: Route `<Route path="/agb/:token" element={<AgbConfirm />} />` hinzugefügt (war vergessen).
    - `AdminDashboard.jsx`: doppelter `FileText`-Import aus lucide-react entfernt (Compile-Fehler blockte den gesamten Frontend-Bundle).
    - `models/schemas.py`: `Student` erweitert um `agb_sent_at`, `agb_sent_by`, `agb_confirmed_at`, `agb_confirmed_version`, `agb_confirmation_expires` (alle Optional[str] = None). Ohne diese Deklaration filterte FastAPI die Felder aus `GET /api/students` raus → TermsManager-Badges zeigten fälschlich immer „Offen". `agb_confirmation_token` bewusst NICHT im Response-Model, weil Client-Secret.
  - **Testing**: `/app/backend/tests/test_iteration49_terms_mail.py` (12 Tests, 100 %). Frontend E2E via `testing_agent_v3_fork` bestätigt: /agb/{token} rendert korrekt (agb-body + confirm-button → agb-thanks), verbrauchter Token zeigt agb-invalid, Admin-Mail-Tab zeigt config-error-Panel, Admin-AGB-Tab persistiert PATCH und Send-Button erzeugt Confirm-URL.

- ✅ **Iteration 48 (11.02.2026) — Zahlungsweise als Dropdown (DONE, Frontend 100 % via testing_agent_v3_fork):**
  - Native `<select>` für Zahlungsweise in Neuer Rechnung + jeder Rechnungs-Zeile durch shadcn `DropdownMenu` ersetzt. Trigger zeigt farbigen Punkt + Label + Chevron; Optionen zeigen Farbpunkte + grünes Häkchen für aktuelle Auswahl. `PAYMENT_META` erweitert mit `dot`-Farbe pro Zahlungsmethode. Idempotent (kein PATCH bei Klick auf gleiche Methode), Inline-Update ohne Reload. Konsistent mit Status-Dropdown aus Iteration 47.

- ✅ **Iteration 47 (11.02.2026) — Rechnungs-Status als Dropdown (DONE, Frontend 100 % via testing_agent_v3_fork):**
  - Statuspill (Offen/Bezahlt/Storniert) auf bestehenden Rechnungen ist jetzt ein **shadcn `DropdownMenu`** statt zyklischer Klick-Button. Chevron-Icon signalisiert Klickbarkeit, aktueller Status ist mit grünem Häkchen markiert. `setStatus` ist idempotent (kein PATCH bei gleichem Status). Testing-Agent bestätigt PATCH+Inline-Update funktioniert, Layout weiter clean an 1440 + 768.

- ✅ **Iteration 46 (11.02.2026) — Rechnungs-Tab Layout-Fix (DONE, Frontend 100 % via testing_agent_v3_fork):**
  - **Problem**: "Neue Rechnung"-Form nutzte `md:grid-cols-6` (6 nebeneinander) und die Rechnungs-Zeile ein fixes 8-Spalten-Pixelraster `[120px_130px_100px_120px_140px_120px_1fr_auto]` (>730px + Gaps). Auf iPad-Portrait (~768px) und sogar bei 1024px liefen "Anlegen"-Button, Status-Select und PDF/E-Mail-Buttons aus dem Container.
  - **Fix** (`InvoicesTab.jsx`): Neue Form auf 2 Reihen aufgeteilt — Row 1 `grid-cols-1 sm:grid-cols-2 lg:grid-cols-4` (Datum/Dauer/Preis/Zahlungsweise), Row 2 `grid-cols-1 sm:grid-cols-[1fr_180px_auto]` (Bemerkungen/Status/Anlegen). Bestehende Rechnungs-Zeile analog: Row 1 `grid-cols-2 sm:grid-cols-3 lg:grid-cols-5` (5 Datenfelder), Row 2 `flex flex-wrap` (Status/Note/PDF/E-Mail/Delete). Alle Original-testids erhalten. Testing Agent bestätigt scrollWidth == clientWidth an allen 3 Viewports.

- ✅ **Iteration 45 (10.02.2026) — Hero-CTA umbenannt + Inline-Editable-Bug gefixt (DONE, Backend 100 % + Frontend 100 % via testing_agent_v3_fork):**
  - **"Probelektion" → "Lektion"**: neue Migration `_migrate_hero_cta_primary` in `seeds/startup.py` überschreibt `hero.cta_primary_de/en` beim Startup, wenn der Wert noch exakt "Jetzt Probelektion anfragen" bzw. "Book/Request trial lesson" ist. Admin-Änderungen bleiben unangetastet.
  - **Inline-Editable klickbar in `<a>`/`<button>`**: `Editable.jsx` hat neu `onClick={e => {stopPropagation(); preventDefault();}}` + `onMouseDown` `stopPropagation`. Root Cause: Der Hero-CTA ist `<a href="#contact">` mit `onClick=scroll('contact')`. Ein Klick in den contentEditable-Span bubblete zum `<a>` und löste die Navigation aus, bevor der Caret gesetzt werden konnte. Nach Fix bleibt `window.location.hash` unverändert, `document.activeElement` ist der Editable-Span, Text kann sofort editiert und via Blur gespeichert werden.

- ✅ **Iteration 44 (10.02.2026) — Student-Portal + Voucher-Modul + KI-Fahrkontrolle-Analyse (DONE, Backend 9/9 + Frontend 100 % via testing_agent_v3_fork):**
  - **Schüler-Portal**: neue Rolle `student` im JWT (Backwards-Compat: alte Tokens ohne Rolle bleiben Admin). Endpoints `POST /api/portal/students/{id}/invite` (Admin, generiert Setup-Token, sendet Einladungs-E-Mail wenn SMTP konfiguriert), `GET /api/portal/setup/validate?token=`, `POST /api/portal/setup`, `POST /api/portal/login`, `GET /api/portal/me`, `GET /api/portal/dashboard` (aggregierte KPIs), `GET /api/portal/invoices` + `/pdf`. Neue Rolle-Trennung: `get_current_admin` und `get_current_student` prüfen JWT-Feld `role` — Cross-Role-Zugriff → 403.
  - **Frontend-Portal-Routes**: `/portal/login`, `/portal/setup?token=…`, `/portal` (Dashboard). Eigener `PortalAuthContext` (localStorage `portalToken`), unabhängig von Admin-Auth. Dashboard zeigt 4 KPI-Kacheln (Fahrstunden, Nächster Termin, Offene Rechnungen, Ausbildungsstand), Ausbildungsfortschritt pro Kategorie (Progressbar), Rechnungsliste mit PDF-Download-Button pro Rechnung, Gutschein-Einlösung.
  - **Voucher-Modul**: neuer Router `vouchers.py` mit Admin-CRUD (`/api/vouchers` GET/POST/PATCH/DELETE, unique-code-Index) und Portal-Redeem (`/api/portal/vouchers/redeem`). Discount-Typen `percent` und `chf`, optionaler `valid_until`. Doppel-Einlösung wird verhindert (409).
  - **KI-Analyse Fahrkontrolle**: neuer Router `fahrkontrolle_ai.py` mit `POST /students/{sid}/fahrkontrolle/ai` (Claude Sonnet 4.5 via `emergentintegrations` + Emergent LLM Key) und `POST /students/{sid}/fahrkontrolle/voice-memo` (OpenAI Whisper). Sammelt Rating-Matrix + letzte Lektionen als Kontext, extra-Note aus Frontend-Textarea + Voice-Memo-Transkript. Antwort: `exam_readiness_percent`, `readiness_label`, `summary_de`, `weak_areas` (max 3, priorisiert), `next_lessons` (max 5, mit Fokus/Zielen/Dauer). Letztes Result auf Student-Doc persistiert (`last_ai_analysis`) — beim Reload sichtbar ohne Model-Aufruf.
  - **Admin-UI-Erweiterungen**: `InviteStudentButton` im Header von `AdminStudentDetail` (öffnet Popover mit Setup-URL + "Link kopieren"). `FahrkontrolleAiPanel` unten im Fahrkontrolle-Tab mit Note-Textarea + Mikrofon-Aufnahme-Button + Analyse-Button + Ergebnis-Anzeige (Prüfungsbereitschafts-Kreis, Schwächen-Karten, Lektionsvorschläge).
  - **Env**: `PUBLIC_SITE_URL` in `/app/backend/.env` gesetzt (Setup-Link-Basis). `EMERGENT_LLM_KEY` bereits vorhanden.
  - **Migrationen**: `db.vouchers.create_index("code", unique=True)`, `db.students.create_index("setup_token", sparse=True)`.
  - **Tests**: `test_iteration44_portal_ai.py` (9 Tests): Invite/Login/Me/Rollen-Trennung, Dashboard-Shape, Portal-PDF-Download, Voucher-CRUD + Redeem + Doppel-Redeem, Claude-AI-Shape. Testing-Agent bestätigt 100 % Frontend über Playwright.

- ✅ **Iteration 43 (10.02.2026) — Konfigurierbare Bewertungsskala + PDF-Legende (DONE, 6/6 Backend-Tests grün):**
  - **Neue Collection `rating_scale`** mit Single-Doc `{levels:[...], retry:{...}}`. Backend-Endpunkte `GET /api/settings/rating-scale` (public) und `PATCH /api/settings/rating-scale` (admin) mit Duplicate/Empty-Validierung.
  - **`useRatingScale` Hook** (in-module Cache + SUBSCRIBERS-Pattern) versorgt `RatingPopup`, `FahrkontrolleTab` mit dynamischen Bezeichnungen/Farben. Fallback auf statische Defaults während des ersten Fetches.
  - **`RatingScaleEditor`** unter "Fahrkontrolle-Stammdaten": pro Level Row mit Chip-Preview, Value/Label-Inputs, Colour-Swatches für BG/FG, Up/Down/Delete + "Level hinzufügen". X-Level ist fest (nicht löschbar), aber Label/Farbe editierbar. Autosave on blur mit "Speichert…"-Indikator.
  - **PDF-Fusszeile**: `_draw_footer` in `fahrkontrolle_pdf.py` erweitert um zentrierte kleine Legende (farbige Chips + Labels) auf JEDER Seite. Matrix-Zellen (`_draw_matrix`) nutzen die dynamische `rating_meta`; Progress-Chart-Weights sind dynamisch aus Anzahl Levels berechnet (`_build_value_weights`).
  - **Tests**: `test_iteration43_rating_scale.py` (6 Tests): GET, PATCH mit 5. Level, Empty/Duplicate-Guards, Retry-Label-Edit, PDF enthält Legenden-Labels. Alle grün.

- ✅ **Iteration 42.2 (10.02.2026) — Blog-Bild-Upload-Bug + Diplome-Button-Position (DONE, End-to-End verifiziert):**
  - **Blog-Hero-Image-Upload Bug**: `EditableImage.jsx` rief `updateFn(path, url)` mit BEIDEN Argumenten auf, egal ob der Konsument einen `onUpdate(url)`-Callback oder den Context-`updateField(path, value)` verwendet. Für Blog-Posts landete daher der Pfad-String `"blog.hero_image"` in der DB statt der URL, das Bild war kaputt. Fix: sauberes if/else `onUpdate ? onUpdate(url) : ctx.updateField(path, url)`. Regressions in Location-Hero/Meet-Photos (die vorher `onUpdate={updateField}` nutzten) durch Wrapper-Callbacks `(url) => updateField("hero_image_url", url)` in `LocHero.jsx` + `LocMeetMap.jsx` gefixt.
  - **About: Diplome-Button neu positioniert**: `CertificatesDialog` akzeptiert jetzt einen `triggerClassName`-Prop. In `About.jsx` verschoben aus der linken (Text-)Column unter das Hunde-Foto in die **rechte Column unter das Nadine-Portrait**, mit grösseren Proportionen (`text-base`, Icon-Kreis `w-9 h-9`, mehr Padding, Schatten).
  - Backend-Upload-Endpoint (`POST /api/upload` → Hetzner S3) getestet: Upload einer Test-PNG + PATCH auf `hero_image_url` liefert korrekten `/api/files/saferide/uploads/...`-Pfad zurück. Location-Hero-Rendering weiter intakt.

- ✅ **Iteration 42.1 (10.02.2026) — Seed-Idempotenz auf Blog + Locations ausgeweitet (DONE, 4/4 Tests grün):**
  - Gleiches Pattern wie in Iter42 auf `blog_posts` und `locations` angewandt: Marker in `_seed_state`, Backfill für Prod-DBs, gelöschte Items kommen NICHT mehr zurück beim Redeploy.
  - Für Locations bleibt die Schema-Migration existierender Docs (FAQs auf 15 Einträge, exam_routes Rename, here_we_drive Felder etc.) unverändert erhalten.
  - Tests: `test_iteration42_seed_idempotency.py` auf 4 Tests erweitert – Delete+Restart-Zyklus wird für Packages, Blog UND Locations verifiziert; alle grün.

- ✅ **Iteration 42 (10.02.2026) — CTA-Cleanup + Seed-Idempotenz für Pakete + QR-Bill-Robustheit (DONE, 2/2 neue Tests + 3/3 Iter41-Tests grün):**
  - **"Probelektion sichern"-CTA** aus `WhySafeRide.jsx` entfernt (Button + `ArrowUpRight`-Import); Closing-Text füllt jetzt die volle Breite. Change reflektiert im Preview.
  - **Seed-Idempotenz für booking_packages**: Neue Helper `_has_been_seeded`/`_mark_seeded` in `seeds/startup.py` schreiben nach dem ersten erfolgreichen Package-Seed einen Marker in die Collection `_seed_state`. Bei allen weiteren Startups (= Redeploys) wird die Default-Liste NUR noch für Schema-Migration (fehlende Felder ergänzen) genutzt – **gelöschte Pakete kommen nicht wieder zurück**. Backfill-Logik erkennt bestehende Prod-DBs (ohne Marker aber mit Paketen) und markiert sie als bereits geseedet. Verifiziert via `test_iteration42_seed_idempotency.py`.
  - **QR-Bill Robustheit**: `_draw_qr_bill` in `routers/invoice_pdf.py` überspringt den `debtor`-Block nun sauber, sobald ZIP oder Ort fehlen – vorher scheiterte die komplette QR-Rechnung an unvollständigen Schüler-Adressen (z. B. Test-Studenten). Empfangsschein/Zahlteil werden weiter gerendert, nur ohne "Zahlbar durch"-Zeile.
  - **Tests**: `/app/backend/tests/test_iteration42_seed_idempotency.py` (2 Tests: DELETE + Restart-Simulation, Marker-Sanity). Iter41-QR-Tests weiter grün. auf Rechnungs-PDF + About Hunde-Foto-Layout + WhySafeRide weisse Typografie (DONE, 3/3 Backend Pytest + Frontend 100 % via testing_agent_v3_fork):**
  - **Swiss QR-Bill (Rechnungs-QR-Slip)** unblocked und live: neuer Migrations-Hook `_migrate_business_bank_defaults` seedet die UBS-Bankdaten (IBAN `CH45 0021 4214 1301 7040 Q`, BIC `UBSWCHZH80A`, Bank `UBS AG, 8098 Zürich`, Kontoinhaber `Nadine Stäubli`) in `business_settings` sobald die Placeholder-Werte (`""`/`"folgt"`) noch aktiv sind. `_draw_qr_bill` in `routers/invoice_pdf.py` neu gebaut: rendert die QR-Bill jetzt auf einer **dedizierten Seite 2** via `c.showPage()`, mit deutscher Überschrift „Zahlteil (Swiss QR-Rechnung)" oben. Seite 1 behält den unveränderten Rechnungsinhalt + Plain-Bank-Footer. SVG→ReportLab via `svg2rlg(BytesIO(...))` (Fix für `<?xml encoding=?>`-Bug in svglib).
  - **PATCH-Invalidierung**: `POST /api/settings/business` löscht jetzt `archive_url`/`archive_path`/`archived_at` auf allen archivierten Rechnungen, sobald sich Absender-/Bank-/MWST-/Logo-Felder ändern. Nächster PDF-Download regeneriert und archiviert das Dokument mit den aktuellen Daten.
  - **About.jsx**: Hunde-Foto neu als 2-Spalten-Grid – links quadratisches Bild (aspect-square), rechts weisse Karten-Box mit Coral-Badge, editablem Display-Caption „Immer mit dabei: Pixie meine vierbeinige Beifahrererin." und Sub-Text-Feld. Neue Content-Keys `about.dog_badge_de/en`, `about.dog_caption_de/en`, `about.dog_sub_de/en`. testids: `about-dog-block`, `about-dog-caption`.
  - **WhySafeRide.jsx**: Overline, H2-Titel, Intro-Absatz und Closing-Absatz auf Weiss (`text-white/80`, `text-white`, `text-white/90`, `text-white`) für den Coral-Gradient-Hintergrund. Die 6 Pillar-Karten mit ihren hellen Cream-Hintergründen bleiben unangetastet — Kontrast bleibt lesbar.
  - **Tests**: `/app/backend/tests/test_iteration41_qrbill.py` (3 Tests, alle grün): PDF hat 2 Seiten mit Zahlteil, business_settings enthält 21-stellige CH-IBAN + BIC + Bank, PATCH → archive_url reset. Testing Agent iteration_41 bestätigt: Backend 100 %, Frontend 100 %.

- ✅ **Iteration 36 (09.02.2026) — Kalender-Layout-Fix + Drag & Drop (DONE, 19/19 Backend + Frontend 100 % via testing_agent_v3_fork):**
  - **Layout-Bug behoben**: `CalendarGrid` nutzt jetzt Flexbox statt CSS-Grid. Zeit-Achse links (64 px absolute Labels), rechts `flex-1 flex` mit N gleichbreiten `flex-1` Tages-Spalten (border-r zwischen ihnen). Jede Spalte ist ein eigener positioning-Kontext — Event-Pills mit `absolute left-1 right-1` können nicht mehr überschiessen. Verifiziert: pill.width (167) < column.width (176), pill.x fällt in column.x-Range.
  - **Drag & Drop**: Pointer-Events auf `EventPill.onPointerDown` startet Drag mit `{id, offsetY}`. `DayColumn.onPointerUp` berechnet Ziel-Slot via `pickupSlot()` mit 30-min-Snap und ruft `handleEventMove(id, newDate)` auf → optimistic setState + PATCH `/api/appointments/{id}` mit Rollback bei Fehler. Toast bestätigt Ziel-Datum/Zeit. Same-day + Cross-day-Moves funktionieren.
  - **NowLine**: Orangener horizontaler Strich mit Punkt-Marker auf der „heute"-Spalte zwischen 06:00-22:00, auto-refresh alle 60 s.
  - **30-min-Trennlinien**: Zarte gestrichelte Linien in `border-[#f1f5f9]` markieren jede halbe Stunde, durchgezogene `border-[#e7e5e4]` jede volle Stunde.
  - **Backend-Härtung**: `PATCH /api/appointments/{id}` validiert jetzt `start_datetime` via `_parse_iso()` und gibt 400 „Ungültiges Start-Datum/Zeit" bei malformed Input zurück (spiegelt POST-Verhalten). Erlaubt Rollback-Path im Frontend bei Drag & Drop.

- ✅ **Iteration 35 (09.02.2026) — Kalender + E-Mail-Tab + Student-Dashboard + iOS PWA (DONE, 15/15 Backend + Frontend 100 % via testing_agent_v3_fork auf Desktop + iPhone 390×844):**
  - **Kalender-Modul** (ersetzt „Buchungen"):
    - Backend `routers/calendar.py`: neue Endpoints `GET/POST/PATCH/DELETE /api/appointments`, öffentliches `GET /api/calendar/{token}.ics` (constant-time-token-Check), `POST /api/calendar/regenerate-token`, `GET /api/students/{id}/summary`.
    - `BusinessSettings.calendar_token` – zufällig generiert (secrets.token_urlsafe(32)) bei erstem Aufruf; lazy backfill für bestehende Datensätze.
    - Legacy `/api/bookings` bleibt für Backward-Compatibility; `_resolve_public_bookings` normalisiert `preferred_date + preferred_time` zu `start_datetime` beim Rendern.
    - Frontend `CalendarManager.jsx`: Wochen- (Mo-So) und Tagesansicht, 6-22 Uhr, 30-min Slots (SLOT_PX=32), klickbare Slots öffnen Termin-Modal, Event-Pills bunt nach Status (confirmed=orange, pending=gelb, cancelled=grau), 7 Felder (Kunde, Datum & Zeit, Dauer, Abholort, Bemerkungen, Telefon, E-Mail) + Status-Dropdown im Edit-Modus.
    - **Nicht-bestätigte Buchungen** als Karten UNTER dem Kalender mit `datetime-local`-Input + „In Kalender"-Button → verschiebt aus dem Anfrage-Pool ins Kalender-Grid.
    - **iCal-Sync-Modal** („iPhone-Sync"-Button oben rechts): zeigt vollständige URL `https://.../api/calendar/{token}.ics`, Kopieren-Button, iOS-Anleitung, „mit einem Tap abonnieren" (webcal://-Prefix), Token-Regeneration mit Bestätigung.
    - Neuer Tab „Kalender" auf Position 2 (Calendar-Icon), alter „Buchungen"-Tab entfernt.
  - **E-Mail-Versand als eigener Tab** (Position 6, Mail-Icon):
    - Neue Komponente `EmailSettingsManager.jsx` extrahiert aus BusinessSettingsManager. `BusinessSettingsManager.jsx` von 442 → 269 Zeilen (SmtpSection samt ihrer 170 Zeilen entfernt, Imports Mail/PlugZap/Download/Copy/ShieldCheck gecleant).
  - **Kunden-Übersicht als Dashboard**:
    - Backend `GET /api/students/{id}/summary` → `{open_invoices_count, open_invoices_sum_chf, invoice_count, upcoming_appointments_count, next_appointment, completed_appointments_count, logged_lessons_count}`.
    - Frontend `AdminStudentDetail.jsx` OverviewTab: neues 4-Kachel-Grid (data-testid=student-summary-tiles) OBEN vor dem Formular: „Offene Rechnungen" (warning-akzentuiert, mit CHF-Summe), „Kommende Termine" (primary-akzentuiert, nächster Termin), „Erledigte Termine", „Geloggte Lektionen".
  - **iOS PWA**:
    - Neu `frontend/public/manifest.json` mit `start_url=/admin?tab=students`, `display=standalone`, `theme_color=#0f172a`, `background_color=#fbf9f6`, Icons 192×192 + 512×512.
    - `index.html` Meta-Tags: `apple-mobile-web-app-capable=yes`, `apple-mobile-web-app-title=SafeRide`, `apple-mobile-web-app-status-bar-style=default`, `mobile-web-app-capable=yes`, `format-detection=telephone=no`, `<link rel="manifest">`.
    - iPhone: „Zum Home-Bildschirm hinzufügen" öffnet CMS direkt in der Schülerliste im Vollbildmodus mit Safe-Ride-Logo.


## Iteration 56 – 2026-02-16 (Firma, Volljährigkeit, Fahrstunden-Karten, Verknüpfte Notizen mit Bild)
- **Backend**
  - `models/schemas.py`: `StudentCreate` + `StudentPatch` erhalten `company: str` (Firma für Firmen-Rechnungen).
  - `routers/fahrkontrolle.py`: `FkNoteIn` / `FkNotePatch` / `FkNote` erhalten `image_url: str` (leerer String = kein Bild). POST + PATCH persistieren + `''` löscht das Bild.
  - Regression: 5 neue pytest in `tests/test_iteration56_company_notes_images.py` + 18 bestehende (it26 + it55) unverändert grün.
- **Frontend**
  - `pages/AdminStudentDetail.jsx`:
    - Neuer `ageFromBirthdate(iso)` Helper – berücksichtigt Geburtstag im Kalenderjahr korrekt.
    - Header zeigt roten **`student-minor-badge`** ("Unter 18 · {n}J") bei Alter < 18.
    - Neues Feld **Firma** (`overview-field-firma`) in der Übersicht — landet auch in der Header-Meta-Zeile.
  - `components/admin/students/LessonsTab.jsx`: Komplett neu strukturierte **`LessonCard`**:
    - Dunkler Header mit `L{n}` Badge + inline editierbarem Datum + Dauer (Chip-Style).
    - 3-Spalten-Body: **Strecken** (Anzahl + Chip-Liste), **Bewertungen** (Anzahl + Kommentar-Marker), **Notiz zur Lektion** (autosave textarea).
    - **Verknüpfte Diverse Notizen**: `notesByDate` groupiert `fk_notes` per Datum; Karten zeigen passende Notizen als Footer (`lesson-card-linked-notes-{n}` → `lesson-linked-note-{noteId}` inkl. Bild-Thumbnail).
  - `components/admin/students/FahrkontrolleTab.jsx`: **DiverseNotesSection** unterstützt jetzt Bild-Upload via `/api/upload` (Hetzner S3):
    - Neuer Bild-Button (`fk-note-new-image-btn` / `fk-note-edit-image-btn-{id}`), Vorschau (`fk-note-new-image-preview`), Entfernen (`fk-note-new-image-remove`), Anzeige in Liste (`fk-note-image-{id}`).
    - Bilder werden per `resolveUrl()` (aus `lib/api.js`) korrekt mit dem Backend-Host aufgelöst.
- **Testing**: `testing_agent_v3_fork` → Backend 5/5 + Regression 18/18 + Frontend 12/12 E2E grün, keine Bugs.


## Iteration 59 – 2026-02-20 (SEO-Audit-Umsetzung 3–7 + Vanity URLs)
- **Meta-Tags** (`frontend/public/index.html`)
  - `theme-color` von `#fbf9f6` → **`#000000`** (Corporate-Design).
  - Statische Fallback-Meta-Description erweitert (~155 Zeichen mit CTA "Buche jetzt deine Fahrstunde – ich freue mich auf dich!").
- **Runtime-Meta-Description** (`components/site/Seo.jsx` + `pages/Home.jsx`)
  - Neue CMS-Felder **`seo_description_de` / `seo_description_en`** in `seeds/defaults.py` (155/163 Zeichen, mit CTA).
  - `Home.jsx` verwendet primär `seo_description_de/en`, fällt auf `hero.subtitle_*` und dann auf Hardcoded-String zurück.
  - Idempotenter Deep-Merge in `seeds/startup.py` seedet die Felder automatisch in bestehende DBs.
- **Sitemap-Prioritäten** (`backend/routers/sitemap.py`)
  - Location-URLs jetzt differenziert: **0.9** für Haupt-Hubs (Einsiedeln, Lachen, Wädenswil, Chur, Pfäffikon-SZ, Rapperswil) vs. **0.7** für Nebenstandorte (Altendorf, Domat-Ems, Horgen, Kaltbrunn, Landquart, Lenzerheide, Reichenburg, Richterswil, Siebnen, Wetzikon, Zizers).
- **VKU-Link im FAQ** (`seeds/defaults.py` + `seeds/startup.py` + `components/site/HomeFaq.jsx`)
  - FAQ-Schema erweitert um optionale Felder `link_url`, `link_de`, `link_en`.
  - `hf5` (VKU-FAQ) hat jetzt "→ Mehr zum VKU erfahren" als interner Link zu `/vku`.
  - `HomeFaq.jsx` rendert unter der Antwort einen React-Router `<Link>` (kein `dangerouslySetInnerHTML`).
  - Migration `_migrate_vku_faq_link()` ergänzt die Felder in bestehenden DBs (nur wenn `link_url` fehlt).
- **Google-Reviews-CTA** (`seeds/defaults.py` + `components/site/Testimonials.jsx`)
  - Neues CMS-Feld **`google_write_review_url`** (leer per Default – noch keine Place-ID).
  - CTA-Link priorisiert `google_write_review_url` und zeigt "Bewertung schreiben" / "Write a review" wenn gesetzt, sonst weiterhin `google_reviews_url` mit Text "Auf Google ansehen".
  - Nadine muss ihre Google-Business-Profile Place-ID einmal ermitteln (siehe Next Action) und dann via Inline-CMS eintragen: `https://search.google.com/local/writereview?placeid=<PLACE_ID>`.
- **Vanity URLs** (`frontend/src/App.js`)
  - Neue Kurz-Routen die per `<Navigate to="/#anchor" replace />` auf die Homepage-Anker leiten:
    - `/uebermich`, `/übermich`, `/%C3%BCbermich` → `/#about`
    - `/preise` → `/#pricing`
    - `/angebot` → `/#services`
    - `/kontakt` → `/#contact`
  - `Home.jsx` scrollt automatisch zum Anchor (bestehendes `useEffect` mit `document.getElementById(hash).scrollIntoView`).
  - Bereits vorhandene Direkt-Routen (`/ablauf`, `/vku`, `/blog`, `/buchung`, `/partner`, `/impressum`, `/datenschutz`) unverändert.
- **Testing**: Curl `/api/sitemap.xml` (17 Location-URLs mit gestaffelten Prioritäten), Curl `/api/content` (seo_description_* + hf5.link_* + google_write_review_url alle vorhanden), Screenshots von `/uebermich`, `/übermich`, `/preise`, `/angebot`, `/kontakt`, `/#faq` alle erfolgreich, Playwright verifiziert `theme-color=#000000` und Meta-Description-Länge = 155.


## Iteration 60 – 2026-02-20 (Vanity-URL SEO-Boost: Sitemap + SiteNavigation JSON-LD)
- **Sitemap** (`backend/routers/sitemap.py`)
  - Neue Einträge für Vanity-URLs `/uebermich`, `/preise`, `/angebot`, `/kontakt` mit `priority=0.6`, `changefreq=monthly`.
  - Zweck: Google discovert die Kurz-URLs als valide Entry-Points, was Sitelinks unterhalb des Haupttreffers begünstigt.
- **SiteNavigationElement JSON-LD** (`pages/Home.jsx`)
  - Neues `ItemList`-JSON-LD `@id={origin}/#navigation` mit 7 `SiteNavigationElement`-Items (Über mich, Angebot, Preise, VKU, Ablauf, Blog, Kontakt).
  - Jedes Item nutzt die Vanity-URL (nicht Anchor) als kanonische URL → sagt Google: "Das ist die Kurzform meiner Kernbereiche".
  - Bilingual (DE/EN) mit Beschreibungen (`description`-Property) für zusätzliche Kontext-Signale.
  - Bing indexiert `SiteNavigationElement` weiterhin explizit; Google parst es als Struktur-Signal.
- **Testing**: Playwright JSON-LD-Extraktion zeigt jetzt 4 Struct-Data-Objekte (`LocalBusiness/DrivingSchool`, `WebSite`, `ItemList#navigation`, `FAQPage`), Sitemap-Curl zeigt die 4 neuen Vanity-URLs.


## Iteration 61 – 2026-02-20 (PDF-Fix + Region-Tabs)
- **PDF-Fix: Paragraph-Overflow auf letzter Seite** (`backend/routers/fahrkontrolle_pdf.py`)
  - Root Cause: In `_draw_journal` wurde `para_h` (bis 60 mm) NACH dem Zeichnen mit `ensure_space(15mm)` geprüft. Auf der letzten Seite konnte ein langer Massnahmenplan-Kommentar deshalb in den Legend/Footer-Bereich hineinragen.
  - Fix: Paragraph-Höhe **VOR** dem Zeichnen messen; `item_block_h = max(badge_h, para_h + 5 mm) + 6 mm`, dann `ensure_space(item_block_h)` — bricht sauber auf eine neue Seite um bevor Überlappung entsteht.
- **Diverse Notizen am Ende des PDFs** (`backend/routers/fahrkontrolle_pdf.py`)
  - Neue Funktion `_draw_notes()` — startet immer auf einer neuen Seite nach dem Ausbildungsjournal.
  - Header: **"Diverse Notizen"** + Zähler-Subtitle (z.B. "8 Einträge · chronologisch, neueste zuerst").
  - Layout: Datum-Pill (orange, links) + Paragraph (rechts). Row-Separator zwischen Notizen.
  - Sortierung: **Chronologisch, neueste zuerst** (kommt bereits sortiert aus MongoDB: `.sort("date", -1)`).
  - Bilder werden **NICHT** gedruckt (Wunsch Kunde).
  - Fließt bei Bedarf auf mehrere Seiten (Pre-Measure vor Draw wie oben).
- **Region-Tabs in Schüler-Übersicht** (`components/admin/students/StudentsManager.jsx`, `pages/AdminStudentDetail.jsx`, `models/schemas.py`)
  - Neues Feld `Student.region` (Werte: `""`, `"gr"`, `"sz_zh"`, `"other"`).
  - **3 Tabs** über der Liste: **Graubünden**, **Schwyz / Zürich**, **Übrige**, jeweils mit Zähler-Pill.
  - Manuelle Zuweisung: Dropdown "Region (Tab-Zuordnung)" im Overview-Tab des Schüler-Details UND im "Neuer Schüler"-Formular.
  - Leere/unbekannte Region → automatisch im Tab "Übrige".
  - Aktive Tab-Auswahl persistiert in `localStorage` (`admin.students.region_tab`).
- **Testing**: Backend Curl `PATCH /api/students/{id}` mit `{"region":"gr"}` erfolgreich. PDF-Regression mit synthetischem Worst-Case (5 Lektionen × 3 lange Kommentare) generiert 5-seitiges PDF, Seite 4 zeigt sauberen Text-Abschluss ohne Legend-Overlap, Seite 5 = "Diverse Notizen" mit 8 Notizen chronologisch. Frontend Playwright: 3 Tabs mit korrekten Zählern (GR/SZ_ZH/Übrige = 1/0/7), Region-Dropdown im Overview mit 4 Optionen sichtbar.


## Iteration 62 – 2026-02-20 (Multi-Beleg + Fertige-Archiv + Neuer-Lektion-Modal)
- **Ausgaben Multi-Beleg-Upload** (`models/schemas.py`, `pages/AccountingPage.jsx`)
  - Neues Feld `Expense.receipt_urls: list[str]` (max 10 Belege). Bestehendes `receipt_url` bleibt als DEPRECATED Legacy-Feld erhalten und wird bei neuen Uploads mit `receipt_urls[0]` befüllt (Backwards-Compat).
  - `<input type="file" multiple>` erlaubt mehrere JPG/PDF gleichzeitig hochzuladen.
  - Neue `<ReceiptThumb>` Komponente: 36×36 Miniaturen mit Image-Preview für JPG/PNG/WebP und FileText-Icon für PDF. Hover zeigt roten X-Button zum Entfernen.
  - Existierende Ausgaben (nur `receipt_url`) werden dank `attachmentsOf()`-Fallback korrekt angezeigt (keine Datenmigration nötig).
  - Grid `md:grid-cols-[110px_130px_1fr_180px_170px_44px]` vergrössert damit Thumbnails nebeneinander Platz haben.
- **„Fertige Schüler"-Archiv** (`models/schemas.py`, `components/admin/students/StudentsManager.jsx`, `pages/AdminStudentDetail.jsx`)
  - Neue Student-Felder `archived: bool` + `passed_date: str`.
  - 4. Tab **„Fertige"** in `StudentsManager` neben GR / SZ·ZH / Übrige.
  - Grüner **„Archivieren"**-Button oben im Schülerdetail neben dem Namen. Öffnet Prompt für Prüfungsdatum (default heute), setzt `archived=true` + `passed_date=YYYY-MM-DD`.
  - Bei archivierten Schülern zeigt der Button **„Reaktivieren"** und der Nachfrage-Dialog erlaubt es die Archivierung rückgängig zu machen (setzt `archived=false`, `passed_date=""`).
  - Grüne „✓ Bestanden · DD.MM.YYYY"-Badge neben dem Namen im Detail-Header UND in der Schülerliste.
  - Archivierter Schüler landet IMMER im Tab „Fertige" – unabhängig von seiner `region`. Bei Reaktivierung fällt er zurück auf seinen `region`-Tab.
  - Row-Styling im „Fertige"-Tab mit grünem Akzent (`border-[#166534]/30 bg-[#f0fdf4]`).
- **Mobile-Redesign „Neue Lektion" Modal** (`components/admin/students/NewLessonModal.jsx`, `FahrkontrolleTab.jsx`)
  - Neue Komponente `NewLessonModal.jsx`. Öffnet als Full-Screen-Modal auf Mobile / Zentriertes 3xl-Dialog auf Desktop.
  - Sticky Header (Datum-Input + „Letzte Bewertungen übernehmen"-Button) und Sticky Footer („X Bewertungen · Abbrechen · Lektion speichern").
  - Scrollbarer Body mit Kapitel-Karten – Klick öffnet den expandierbaren Bereich mit 1–5-Bewertungsbuttons + MessageSquare-Icon pro Subitem (analog Bild 5).
  - „Letzte Bewertungen übernehmen": Liest die neueste Bewertung pro Subitem über alle Vorlektionen und setzt sie als Ausgangspunkt (rückgängig durch erneutes Tippen).
  - Save-Flow: `POST /fahrkontrolle/students/{id}/lessons` → dann `PUT /assessments` für jede bewertete Subitem parallel via Promise.all. `onCreated` liefert die neue Lektion + Assessments zurück und `FahrkontrolleTab` merged sie in seinen State — Matrix-Ansicht darunter aktualisiert automatisch.
  - **Keine bestehende Logik verändert**: Der alte Matrix-View bleibt komplett unverändert, Zellen im Popup weiterhin editierbar wie bisher, Diverse Notizen, KI-Analyse etc. alle unverändert.
- **Testing**: Playwright Screenshots aller drei Features. Backend: PATCH archived/passed_date verifiziert, POST expense mit receipt_urls verifiziert (3 URLs im Response). Frontend: Modal → 8 Kategorien geladen, Subitems mit `title_de` korrekt gerendert, Rating-Button-Click aktualisiert Drafts, Save schliesst Modal und Matrix zeigt neue L1-Spalte mit 3 Werten (2,3,4). Toast "Lektion 1 angelegt (3 Bewertungen)" bestätigt End-to-End-Flow.

- ✅ **Iteration 64 (14.02.2026) — Kalender-Einstellungen (Phase 1) + Öffentliches Buchungs-Widget (Phase 2) (DONE, 12/12 Backend + 100 % Frontend via testing_agent_v3_fork):**
  - **RichTextEditor (NEU)** `/app/frontend/src/components/admin/booking/RichTextEditor.jsx`: leichter contentEditable-Editor mit Toolbar (Fett/Kursiv/Unterstrichen/Liste/Link/Zeilenumbruch) + Platzhalter-Chips ({name}/{datum}/{uhrzeit}/{dauer}/{abholort}/{fahrzeug}/{fahrlehrerin}) für die E-Mail-Vorlagen. Erhält Cursor-Selektion beim Chip-Klick via `mousedown+preventDefault`.
  - **CalendarManager Integration**: Neuer „Einstellungen"-Button (Zahnrad-Icon, data-testid=`calendar-settings-btn`) rechts oben in der Kalender-Toolbar toggelt die bestehende `BookingSettings.jsx`-Ansicht (4 Sektionen: Öffnungszeiten & Puffer, Fahrzeuge, Abholorte & Reisezeit-Matrix, E-Mail-Vorlagen).
  - **Public Booking Backend (NEU)** `/app/backend/routers/public_booking.py`:
    - `GET /api/booking/public/vehicles` – aktive Fahrzeuge (id, name, transmission, category, allowed_durations)
    - `GET /api/booking/public/pickup-locations` – Abholorte (id, name, address)
    - `GET /api/booking/public/slots?date=YYYY-MM-DD&duration_min=X&pickup_id=Y` – intelligenter Slot-Algorithmus (respektiert Öffnungszeiten der Wochentage, `default_buffer_min`, **Reisezeit-Matrix** zwischen unterschiedlichen Abholorten der jeweiligen Vor-/Nachtermine)
    - `POST /api/booking/public/request` – speichert Anfrage in `db.bookings` mit `status="pending"`, `source="public"`, `entry_type="appointment"` (erscheint im Admin-Kalender in „Nicht bestätigte Buchungen"). Server-seitiger Konflikt-Guard verhindert Race-Conditions (HTTP 409 wenn Slot in der Zwischenzeit belegt wurde).
  - **BookingWizard (NEU)** `/app/frontend/src/components/site/BookingWizard.jsx`: 6-Schritt-Assistent (Datum → Fahrzeug → Dauer → Abholort → Slot → Kontakt) mit Progress-Bar-Header, dynamischen Dauer-Optionen aus der Fahrzeug-Config, freien Slots im 15-Min-Raster nur bei tatsächlich verfügbaren Zeiten, Success-Screen „Anfrage eingegangen!" mit Zusammenfassung. Data-testids: `wizard-{back,next,submit,date-input,vehicle-*,duration-*,pickup-*,slot-*,firstname,lastname,email,phone,notes}`, `booking-wizard-success`.
  - **BuchungPage Integration**: Neue Sektion `#termin-buchen` oberhalb der Paket-Auswahl mit Überschrift „Direkt einen Termin anfragen." + Trenner „Oder ein Paket kaufen". Paket-Flow + Canton-Filter unverändert.
  - **Regression**: Pytest-Suite `/app/backend/tests/test_public_booking.py` mit 12 Tests (Vehicles/Locations, Slot-Algorithm bei Werktag/Sonntag/vergangenem Datum, Full-Roundtrip mit Slot-Belegung + Admin-Sicht + Cleanup, Ungültige Eingaben). Testing-Subagent bestätigt Backend 100 % + Frontend 100 % keine Regressionen.


- ✅ **Iteration 65 (14.02.2026) — Buchungsanfragen-Admin + Feiertage/Ferien (DONE, 21/21 pytest grün + Testing-Agent 100 % Backend + 100 % Frontend):**
  - **Admin-Tab „Buchungsanfragen"** (`/app/frontend/src/components/admin/booking/BookingRequestsManager.jsx`, neu): eigener Sidebar-Eintrag zwischen Kalender und Buchhaltung. Filter-Chips (Offen / Bestätigt / Abgesagt / Alle) mit Live-Counts. Liste zeigt Kunde, Datum, Uhrzeit, Dauer + Zeitangabe. Detail-Panel mit Kontakt-Links (mailto/tel), Fahrzeug, Abholort, Notiz. Drei Aktionen mit Confirm-Modals:
    - **Bestätigen** → `POST /api/booking/requests/{id}/approve`
    - **Verschieben** → Datum + Uhrzeit-Modal → `POST .../reschedule`
    - **Ablehnen** → Grund-Textarea-Modal → `POST .../decline`
  - **Automatischer E-Mail-Versand** (`/app/backend/routers/booking_admin.py`, neu): jede Aktion versendet die passende Vorlage (`booking_email_templates.kind = requested/confirmed/rescheduled/cancelled`) via bestehendem SMTP aus `BusinessSettings`. Platzhalter-Substitution ({name}, {datum}, {uhrzeit}, {dauer}, {abholort}, {fahrzeug}, {fahrlehrerin}). SMTP-Fehler blocken den Status-Wechsel NICHT — sie werden als `email_error` im Response-Body zurückgegeben und als Warning-Toast angezeigt.
  - **Shared SMTP-Helper** (`/app/backend/core/email.py`, neu): `build_smtp_config`, `open_smtp`, `render_template`, `send_email`, `html_to_text` extrahiert aus `invoice_email.py`, damit alle Sender die gleiche Config-Kette nutzen.
  - **Feiertage & Ferien** (5. Sektion in `BookingSettings.jsx`): eigene aufklappbare Sektion mit Jahres-Gruppierung, Inline-Rename, Add-Form (Datum + Bezeichnung). Backend: `GET/POST/PATCH/DELETE /api/booking/blocked-dates` (Dedupe nach Datum, PATCH ändert Label oder Datum).
  - **Slot-Algorithmus** (`public_booking.py` aktualisiert): prüft `db.calendar_blocked_dates` VOR den Wochentag-Öffnungszeiten und liefert `reason=blocked_date` + `blocked_label` zurück. Frontend `BookingWizard.jsx` zeigt daraufhin „Dieser Tag ist gesperrt ({label}). Bitte wähle einen anderen Tag." — Schüler können den Tag nicht buchen.
  - **Race-Condition-Guard** (`public_booking.py` POST /request): 409-Fehler wenn Slot inzwischen belegt ist. Verhindert Doppelbuchungen zwischen Absenden und Admin-Approval.
  - **Regression**: `/app/backend/tests/test_booking_admin.py` (neu, 9 Tests) + `test_public_booking.py` (12 Tests) = 21/21 pytest grün. Testing-Subagent bestätigt kompletten End-to-End-Flow (Approve/Reschedule/Decline + Feiertag anlegen + Wizard-Sperre).



- ✅ **Iteration 66 (14.02.2026) — iCal-Sync in Slot-Berechnung (DONE, 24/24 pytest grün):**
  - **Externe iCal-Feeds blockieren jetzt öffentliche Slots**: Der Slot-Algorithmus in `public_booking.py` importiert `_load_external_events` aus `calendar.py` und fügt private iPhone/Google-Termine (aus `settings.external_ical_urls`) als zusätzliche „belegt"-Intervalle in die Konfliktprüfung ein. Der bestehende 5-Minuten-Cache und die HTTPS/webcal-Auto-Umschreibung werden mitverwendet.
  - **Neuer Helper** `_external_intervals_on(date_iso)`: konvertiert iCal-Events des Tages in Minuten-of-Day-Intervalle (mit `pickup_id=None`, damit sie nur den Standard-Puffer, nicht die Reisezeit-Matrix, brauchen). Ganztägige Events und über Mitternacht laufende Termine werden korrekt auf den Zieltag geclippt.
  - **POST /request Konflikt-Guard erweitert**: HTTP 409 wird jetzt auch geworfen, wenn ein Slot mit einem privaten iCal-Event überlappt — nicht nur wenn eine andere pending Booking existiert.
  - **UI-Text im IcalModal präzisiert**: „…blockieren Doppelbuchungen — sowohl im Admin-Kalender als auch im öffentlichen Buchungs-Widget."
  - **Regression** `/app/backend/tests/test_ical_slot_integration.py` (neu, 3 Tests): startet einen lokalen HTTP-Server der ein VCALENDAR/VEVENT für 14:00–16:00 UTC ausliefert, registriert es via `POST /calendar/external-feeds`, invalidiert den Cache via `/refresh` und verifiziert: (a) `/slots` schließt 14:00–15:30 aus, (b) `POST /request` mit 14:30 liefert 409, (c) `POST /request` mit 09:00 (außerhalb) liefert 200. Gesamt-Suite: 24/24 grün.


- ✅ **Iteration 67 (29.09.2026) — Zahlungsdatum + Mahnwesen + Duplikat-Warnung (DONE, 15/15 pytest grün · Backend + Frontend testing_agent 100 %):**
  - **Zahlungseingang bei Rechnungen (`paid_at`):**
    - Neues Feld `paid_at` (ISO-Datum) in `StudentInvoice` und `StudentInvoicePatch` (`/app/backend/models/schemas.py` 395-419).
    - PATCH-Handler `student_invoices.py` L120-180: setzt `paid_at = heute` automatisch beim Wechsel Status → `paid` (wenn nicht explizit übergeben), löscht es beim Wechsel weg von `paid`.
    - Frontend `InvoicesTab.jsx`: neuer `PaidDateModal` öffnet sich beim Setzen des Status auf „Bezahlt" via Dropdown, Default = heute, überschreibbar. Status-Pill zeigt „Bezahlt · dd/mm/yyyy" wenn `paid_at` gesetzt.
    - PDF-Generator (`invoice_pdf.py`): grosser diagonaler „BEZAHLT"-Wasserzeichen-Stempel + „Bezahlt am dd.mm.yyyy" in Meta-Zeile. Für `status=paid` wird kein Swiss QR-Bill mehr angehängt.
  - **Mahnwesen (Dunning):**
    - Neuer Router `/app/backend/routers/invoice_reminders.py` mit 4 Endpoints:
      - `POST /students/{sid}/invoices/{iid}/reminder/preview` → gibt Betreff/Body/Fee für die berechnete oder angeforderte Mahnstufe zurück (kein Versand)
      - `POST /students/{sid}/invoices/{iid}/reminder` → sendet die Mahn-E-Mail via Resend/SMTP, aktualisiert `reminder_level`, `reminder_fee_chf`, `last_reminder_at`, invalidiert das PDF-Archiv, PDF wird mit Mahngebühr regeneriert
      - `POST /students/{sid}/invoices/{iid}/reminder/reset` → setzt Mahnstufe wieder auf 0 (falls versehentlich versendet)
      - `GET /accounting/reminders/candidates` → alle überfälligen Rechnungen mit `days_overdue` und `next_level`
    - Neue Felder in `StudentInvoice`: `reminder_level` (0-3), `reminder_fee_chf`, `last_reminder_at`.
    - PDF-Generator zeigt bei `reminder_level ≥ 1` einen anderen Titel („Zahlungserinnerung zu Rechnung RE-…", „2. Mahnung zu…", „3. Mahnung zu…") und listet die kumulative Mahngebühr im Total-Block.
    - Frontend `InvoicesTab.jsx`: neuer `ReminderModal` mit Level-Toggle (1/2/3), editierbaren Betreff/Body-Feldern (Standard aus Settings vorgeladen), Mahngebühr-Feld, Empfänger. Preview wird bei Level-Wechsel neu geladen. Reminder-Badge (`1./2./3. Mahnung`) neben Status-Pill sichtbar wenn `reminder_level > 0`.
  - **Konfigurierbare Mahntexte (in `BusinessSettings`):**
    - Neue Felder: `payment_deadline_days` (default 10), `reminder_interval_days` (default 10), `reminder_fee_1/2/3` (default 0/20/40 CHF), `reminder_1/2/3_subject`, `reminder_1/2/3_body` mit sinnvollen deutschen Standard-Texten inkl. Platzhaltern `{first_name}`, `{number}`, `{total}`, `{days_overdue}`, `{reminder_fee}`, `{new_total}`, `{invoice_date}`, `{business_name}`.
    - Neue Sektion „Mahnwesen · Vorlagen & Fristen" in `EmailSettingsManager.jsx` (Admin → Mail → E-Mail Einstellungen).
    - `get_or_create_settings` in `business_settings.py` L37-70: füllt fehlende Felder in Legacy-Dokumenten automatisch mit Model-Defaults (schema evolution).
  - **Duplikat-Warnung bei Schüler-Anlage:**
    - Neuer Endpoint `GET /api/students/check-duplicate?first_name=X&last_name=Y` in `students.py` L17-45. Regex mit `^`/`$`-Anchor + `IGNORECASE` → case-insensitive exakter Match.
    - Frontend `StudentsManager.jsx`: Modal `DuplicateStudentWarning` erscheint beim Submit, wenn Backend Matches liefert. Zeigt bestehende Schüler mit Kontaktdaten, Kategorie, Anlagedatum, „Öffnen"-Link + Buttons „Abbrechen" / „Trotzdem anlegen".
    - Nicht-blockierend: hard-block wäre falsch (z. B. Vater + Sohn mit gleichem Namen).
  - **Test-Coverage** `/app/backend/tests/test_iteration66_paid_reminder_duplicate.py` (neu, 15 Tests): 
    - Paid_at auto-stamp + manual override + reset
    - Reminder preview (auto-level, forced level, fee correctness)
    - Reminder send blocked without SMTP (400 mit klarer Fehlermeldung)
    - Reset-Endpoint
    - Reminder-Candidates-Listing (nur open, nicht direct)
    - Business-Settings Backfill für Legacy-Dokumente
    - Duplicate-Check case-insensitive Match + case-sensitive Non-Match + leerer Query
  - **Regression sauber**: existing invoice/PDF/AGB/booking flows unverändert.


- ✅ **Iteration 68 (29.09.2026) — Mahnwesen-Übersicht in Buchhaltung (DONE, Testing-Agent 100 % Backend + 100 % Frontend):**
  - **Neuer Sub-Tab „Mahnwesen"** in `/app/frontend/src/pages/AccountingPage.jsx` (zwischen Rechnungen und Ausgaben) mit `BellRing`-Icon (`data-testid="accounting-subtab-reminders"`).
  - **`RemindersSubtab`-Komponente** (Zeilen 1789–2160):
    - **5 KPI-Karten**: Offen/überfällig, Noch nicht gemahnt, 1./2./3. Mahnung, >30 Tage, Offener Betrag (Summe inkl. bereits verhängter Mahngebühren).
    - **6 Filter-Chips** mit Live-Counts: Alle, Ohne, 1./2./3., >30 Tage.
    - **Tabelle** mit `reminder-row-<id>`: Auswahl-Checkbox, PDF-öffnen-Link auf Rechnungsnr., Schüler mit E-Mail-Warnung falls keine hinterlegt, Datum, Tage-überfällig-Badge (color-coded), Mahnstufe + Vorschlag, Betrag mit Mahngebühr-Hinweis, Aktionen (Bezahlt-Button grün + Mahnen-Button amber).
    - **Zeilenhintergrund** gestuft nach Dringlichkeit: rot-tint (≥30 T), amber-tint (≥14 T), neutral.
    - **Bulk-Send** mit „Ausgewählte mahnen"-Button (`reminders-bulk-send`) → Bestätigungs-Modal → sequenzielle POST `/reminder` mit `level = next_level`. Zeilen ohne E-Mail werden übersprungen (Checkbox disabled).
    - **QuickReminderModal** (identische Semantik wie `ReminderModal` in InvoicesTab): Level-Toggle 1/2/3, Preview via POST `/reminder/preview`, editierbare Empfänger/Gebühr/Betreff/Body. Level-Wechsel triggert Re-Preview.
    - **QuickPaidModal**: Zahlungsdatum-Picker (Default heute), PATCH auf Rechnung mit `status=paid` + `paid_at`.
  - **Backend unverändert** — nutzt bestehenden `GET /accounting/reminders/candidates` aus Iteration 67.
  - **Keine Regression**: Alle 7 bestehenden Buchhaltungs-Sub-Tabs (Übersicht, Monatsjournal, Rechnungen, Ausgaben, Kontenplan, Erfolgsrechnung, DIREKT) laufen unverändert weiter.


- ✅ **Iteration 69 (29.09.2026) — Zahlungseingang via Zeilen-Klick + Mahn-Bestätigungs-Dialog (DONE, Testing-Agent 100 % Frontend, 100 % Backend nach Nachfix):**
  - **Zahlungseingang per Zeilen-Klick in Buchhaltung → Rechnungen:**
    - Neues Feld `paid_amount_chf` in `StudentInvoice` + `StudentInvoicePatch` (`/app/backend/models/schemas.py`).
    - PATCH-Handler `student_invoices.py`: bei Wechsel `status='paid'` ohne expliziten Betrag wird automatisch die volle Rechnungssumme (price × (1 + MWST/100) + Mahngebühr) als `paid_amount_chf` gesetzt. Bei Reset zu `status='open'` wird `paid_amount_chf` auf 0.0 zurückgesetzt.
    - `GET /accounting/invoices` liefert jetzt `paid_at`+`paid_amount_chf`+`reminder_level`+`reminder_fee_chf`+`last_reminder_at` mit sinnvollen Defaults für Legacy-Dokumente (`.setdefault()` im Response-Handler).
    - **Data-Migration ausgeführt**: 6 Legacy-Rechnungen wurden mit `paid_at=''`, `paid_amount_chf=0.0`, `reminder_level=0`, `reminder_fee_chf=0.0`, `last_reminder_at=''` backfilled.
    - Frontend `AccountingPage.jsx` `InvoicesSubtab`: gesamte Zeile ist klickbar (`cursor-pointer` + `onClick={() => setPaymentModal(i)}`), Rechnungsnummer/PDF-Button verwendet `event.stopPropagation()` damit Klick auf Nummer ausschliesslich PDF öffnet.
    - **Neues `PaymentEntryModal`** (`AccountingPage.jsx` L2408+): Titel „Zahlungseingang erfassen", Zeigt Rechnungsbetrag (inkl. Mahngebühr) prominent, Datum-Feld (Default heute, oder existing `paid_at`), Betrag-Feld (Default = voller Betrag, oder existing `paid_amount_chf`), „Voll"-Shortcut-Button, farbige Diff-Anzeige bei Unter-/Überzahlung. Bei bereits bezahlter Rechnung: Info-Banner + „Wieder auf Offen setzen"-Link. Speichern → PATCH mit `{status:'paid', paid_at, paid_amount_chf}`.
    - `StatusPill` erweitert um optionale `paidAt`+`paidAmount` Props → zeigt „Bezahlt / 25.09.2026 · CHF 100.00" mehrzeilig.
    - PDF-Generator (`invoice_pdf.py`): Status-Meta-Zeile zeigt bei bezahlter Rechnung mit `paid_amount_chf > 0` das Format „Bezahlt am dd.mm.yyyy · CHF X" statt nur Datum.
  - **Mahnungs-Bestätigungs-Dialog (Ja/Nein):**
    - Sowohl `ReminderModal` (in `/app/frontend/src/components/admin/students/InvoicesTab.jsx`) als auch `QuickReminderModal` (in `AccountingPage.jsx`, im Mahnwesen-Tab) haben ein zusätzliches Confirm-Overlay bekommen (`data-testid="reminder-confirm-dialog"` bzw. `"quick-reminder-confirm-dialog"`).
    - Beim Klick auf „Mahnung senden" öffnet sich zuerst der Confirm-Dialog mit Zusammenfassung (Level, Empfänger, Mahngebühr, Hinweis „PDF wird angehängt"). Nur bei „Ja, senden" wird tatsächlich POST `/reminder` ausgelöst.
    - „Nein" schliesst nur den Confirm-Dialog, das Haupt-Modal bleibt geöffnet.
    - Bulk-Send in `RemindersSubtab` hatte bereits ein Confirm-Modal (aus Iteration 68).
  - **PDF-Anhang war bereits implementiert** (Iteration 67, `invoice_reminders.py` L305: `build_invoice_pdf(...)` + `send_email(..., attachments=[...])`).
  - **Test-Coverage** `/app/backend/tests/test_iteration69_payment_entry.py`: paid_amount_chf auto-default + custom amount + reset + accounting/invoices contract.


- ✅ **Iteration 70 (29.09.2026) — Migrations-Export für eigenen Server (DONE, per-curl verifiziert):**
  - **Neuer Backend-Endpoint** `GET /api/backup/self-host-export.zip` in `/app/backend/routers/backup.py`. Streamt ein 28-KB-ZIP mit:
    - `manifest.json` — Meta + Datensatz-Zähler + Liste der gestrippten Secret-Felder
    - `README.md` — deutsche Import-Anleitung mit fertigem `mongoimport --jsonArray`-One-Liner für die Zielmaschine
    - `mongo/*.json` — 12 Sammlungen im mongoexport-jsonArray-Format:
      - `fk_categories` (8), `fk_subitems` (39), `rating_scale` (1), `fk_routes` (12)
      - `pickup_locations` (3), `pickup_distances` (3)
      - `vehicles` (3)
      - `calendar_availability` (1), `calendar_blocked_dates` (1)
      - `booking_packages` (7), `booking_email_templates` (4)
      - `business_settings` (1) — **mit 3 Secret-Feldern gestrippt**: `smtp_password`, `imap_password`, `resend_api_key`
    - `logo/<original-name>` — Firmenlogo als Binary (unterstützt: bundled default `/api/assets/logo/default` sowie S3-URLs `/api/files/<key>` und `.../saferide/...`)
  - **Neuer Frontend-Button** „Migrations-Paket für eigenen Server (.zip)" im `BackupManager.jsx` (Admin → Datensicherung), mit Erklärungstext und `data-testid="backup-download-selfhost"`.
  - **Fix in `routers/student_invoices.py`** `list_all_invoices`: setDefaults für `paid_at`, `paid_amount_chf`, `reminder_level`, `reminder_fee_chf`, `last_reminder_at` bei Legacy-Rechnungen (schema-evolution safety).
  - **Data-Migration ausgeführt**: 6 Legacy-Invoices in Mongo mit den neuen Feldern backfilled (`paid_amount_chf=0.0`, `paid_at=""`, etc.).


- ✅ **Iteration 71 (29.09.2026) — Abo-Guthaben (Lesson Credit) (DONE, Backend 9/9 pytest grün, Frontend Testing-Agent 100%):**
  - **Modell-Erweiterungen** (`/app/backend/models/schemas.py`):
    - `StudentCreate`/`Student`: neues Feld `lesson_credit_balance: int` (default 0, ge=0, le=999)
    - `StudentPatch`: `lesson_credit_balance: Optional[int] = Field(ge=0, le=999)` — negative Werte liefern 422
    - `StudentInvoiceCreate`: neues Feld `abo_deduct_count: int` (0–10, User-Input)
    - `StudentInvoice`: Snapshot-Felder `abo_applied` (tatsächlich abgezogen) + `abo_balance_after` (Saldo nach dieser Rechnung) für ewige PDF-Konsistenz
  - **Backend-Logik** (`routers/student_invoices.py`):
    - POST `/students/{id}/invoices`: wenn `abo_deduct_count>0` und `!is_direct` → zieht `min(requested, current_balance)` vom Student-Dokument ab, setzt `abo_applied` und `abo_balance_after` auf der Rechnung
    - Niemals negativ: `abo_applied = min(requested, current_balance)`
    - Activity-Log: „1 Lektion vom Abo abgezogen (verbleibend: 7)"
    - DIREKT-Rechnungen (`is_direct=True`) ziehen NICHTS ab (Spec)
  - **PDF-Hinweis** (`routers/invoice_pdf.py`): bei `abo_applied>0` grüne Zeile unter „Zahlungsweise":
    > Mit Abo bezahlt: 2 Lektionen · verbleibendes Guthaben: 3 Lektionen
    - Nur gedruckt bei `abo_applied>0`; Footer-Note wird automatisch nach unten verschoben
  - **Portal-API** (`routers/portal_data.py`): Dashboard-Response liefert jetzt `student.lesson_credit_balance` (int, legacy-safe via `or 0`)
  - **Admin-Frontend**:
    - **Badge im Student-Header** (`AdminStudentDetail.jsx`, `data-testid="student-abo-badge"`): grün ≥3, gelb 1-2, versteckt bei 0. „Abo · 7 Lektionen" mit Ticket-Icon.
    - **AboCreditPanel** (prominent in Übersicht, oben vor den Stammdaten): Gradient-Karte mit Guthaben-Zahl 5xl, Edit-Mode (Enter speichert, Esc bricht ab), ± Buttons für -1/+1, Quick-Add Buttons +5/+10/+20. Farbwechsel nach Saldo. Minus deaktiviert bei 0.
    - **Rechnungs-Formular** (`InvoicesTab.jsx`): bei `student.lesson_credit_balance>0` erscheint grüne Chip-Row mit „Keine · 1 Lektion · 2 Lektionen · 3 Lektionen" (Quick-Toggles, `data-testid="invoice-new-abo-{0..3}"`). Buttons für n > Saldo sind disabled. Nach Rechnungserstellung wird `onStudentChanged()` → `load()` getriggert, damit Panel + Badge sich sofort aktualisieren.
  - **Portal-Frontend** (`PortalDashboard.jsx`): bei `student.lesson_credit_balance>0` prominenter Gradient-Banner oben vor den KPIs mit grossem Guthaben-Zähler + Ticket-Icon + Hinweis „Deine Lektionen werden bei jeder Fahrstunde automatisch verrechnet" (`data-testid="portal-abo-banner"`, `data-testid="portal-abo-balance"`).
  - **Test-Coverage** `/app/backend/tests/test_iteration71_abo_credit.py` (9 Tests): student patch persist, Rechnung mit abo_deduct_count=2 → applied=2 + balance-3, requested>balance → applied=balance, abo_deduct_count=0 → no-op, is_direct ignoriert, Portal-Dashboard liefert field, negative balance 422, legacy-safe cast, concurrent-create non-negative guarantee.


- ✅ **Iteration 72 (29.09.2026) — Kanton-Tabs für Schülerliste erweitert (DONE):**
  - **Alte Tabs** waren: Graubünden, Schwyz/Zürich, Übrige, Fertige.
  - **Neue Tabs**: Zürich · St. Gallen · Schwyz · Graubünden · Übrige · Fertige (passend zu den auf der Marketing-Startseite genannten Kantonen „ZH · SZ · SG · GR").
  - **Dateien geändert**:
    - `/app/frontend/src/components/admin/students/StudentsManager.jsx`: `REGION_TABS` + `REGION_OPTIONS` neu geordnet, Default-Tab = `zh`, `LEGACY_REGION_MAP` mappt vorhandene `sz_zh`-Einträge transparent auf `sz` (Schwyz), auch der im localStorage gespeicherte Tab-Zustand. Tab-Container mit `overflow-x-auto` + `whitespace-nowrap` für Mobile.
    - `/app/frontend/src/pages/AdminStudentDetail.jsx`: Region-Select-Dropdown im Stammdaten-Edit hat jetzt die 4 Kanton-Optionen (ZH/SG/SZ/GR) + „Übrige".
    - `/app/backend/models/schemas.py`: Kommentar für das `Student.region`-Feld aktualisiert.
  - **Legacy-sicher**: Schüler mit altem `region="sz_zh"` werden automatisch in den Schwyz-Tab einsortiert, OHNE dass die DB migriert werden muss. Der Fahrlehrer kann einzelne Schüler per Dropdown manuell auf Zürich umstellen.
  - **Mobile-UX**: 6 Tabs scrollen horizontal statt zu wrappen (bleibt sauber).

## Iteration 73 – 2026-06 (Schüler-Tabs mit Kantonswappen + globale Suche)
- `components/admin/students/RegionTabs.jsx` (neu): `RegionTabs` + `RegionCrest`. Echte Wappen ZH/SG/SZ/GR (via `CantonWappen`), Schweizer Schild für „Übrige", grüner Haken-Schild für „Fertige".
- Tabs: Mobile 3×2-Kachelraster (alle 6 Tabs ohne Wischen sichtbar), Desktop 1 Zeile mit 6 Kacheln; Zähler-Badge pro Tab.
- Suche (`StudentsManager.jsx`): durchsucht IMMER alle Kantone + Fertige (Vorname, Nachname, Ort, PLZ, E-Mail, Telefon, Erziehungsberechtigte:r; mehrere Wörter = UND). Trefferliste zeigt pro Schüler das Kantonswappen + Regionsname; Tabs zeigen Treffer pro Kanton. Tab antippen = Suche leeren + Region öffnen. X-Button zum Leeren.
- Getestet: Playwright-Selbsttest Mobile (390px) + Desktop (1920px) – OK.

## Iteration 74 – 2026-06 (Eingangs-Benachrichtigung per Mail)
- Tab „Anfragen" umbenannt in **„Kontaktformular Eingänge"** (EN: „Contact form inbox"), Untertitel „X Nachrichten · Y ungelesen".
- Neu `core/notify.py` → `send_admin_notification()`: sendet bei jeder neuen **Buchungsanfrage** (`POST /api/booking/public/request`), **Kontaktformular-Nachricht** (`POST /api/contact`) und **VKU-Anmeldung** (`POST /api/vku/registrations`) ein Mail (FastAPI BackgroundTasks, blockiert die Kundenseite nicht). Reply-To = Kunde, Link „Im Admin öffnen".
- `BusinessSettings.notification_emails` (Komma-getrennt, Validierung + Dedupe im PATCH, 400 bei ungültiger Adresse).
- Admin UI: Mail → E-Mail Einstellungen → Karte „Benachrichtigung bei neuen Eingängen" (`NotificationRecipients.jsx`) + Button „Test-Mail senden" (`POST /api/settings/business/notification/test`).
- Getestet: lokaler SMTP-Debugserver – alle 3 Eingangsarten + Test-Mail an 2 Empfänger zugestellt, HTML escaped. Echter Versand braucht weiterhin Resend/SMTP-Konfiguration.

## Iteration 75 – 2026-06 (Dateiverwaltung übersichtlich + iPhone-App Datei-Öffnen-Fix)
- Dateien & Unterlagen neu: kompakte Liste mit Vorschaubild (JPG) / PDF-Kachel, Kategorie- + Fahrzeug-Badge, Datum/Grösse; Dateiname/Uploader ausgeblendet. Mobile: Kategorie-Chips statt Seitenleiste; Fahrzeug-Filter-Chips; Suche inkl. Fahrzeug.
- Eingabe-/Bearbeiten-Modal (Bottom-Sheet auf Handy, via Portal): Titel, Kategorie (Chips), Fahrzeug optional (Chips aus Buchungs-Fahrzeugen + frei eintippbar), Bemerkungen, Upload-Feld (Titel wird aus Dateiname vorbefüllt). Komponenten in `components/admin/documents/`.
- Backend: `admin_documents.vehicle`, `GET /api/documents/vehicles`.
- iPhone Home-Screen-App: Same-Origin-Links öffneten im App-Fenster ohne Zurück. Fix: `FileLink` (components/FileLink.jsx) + `lib/fileOpen.js` – im Standalone-Modus werden `/api/files/...` Links durch zeitlich begrenzte Hetzner-S3-Links (andere Domain → separates Safari-Fenster mit „Fertig") ersetzt (`POST /api/file-links/presign`, nur APP_NAME-Prefix). Generierte PDFs (Rechnung, Fahrkontrolle, Erfolgsrechnung, Monatsjournal) via `deliverBlob` → `POST /api/file-links/temp` (tmp-links/, Aufräumen >24h) + Toast „Öffnen". Desktop-Verhalten unverändert. Angewendet in Dateien, Schüler-Dokumente, Rechnungs-Archiv, Fahrkontrolle-/Lektionsfotos, Bewertungsfotos, VKU-Ausweis, Buchhaltungs-Belege.
- Getestet: iteration_72 (Backend 10/10, Frontend 100%); Portal-Seite (Schüler) nicht umgestellt.

## Iteration 76 – 2026-11 (Cookie-freie Besucher-Statistik)
- Public tracker `components/site/VisitTracker.jsx` (in App.js): POST /api/track/hit (debounced, landing info: referrer, utm_*, gclid/gbraid/wbraid, fbclid), /api/track/ping alle 45 s. Überspringt /admin, /portal, /agb, /preview, eingeloggte Admins (saferide_admin_token) und Geräte mit ?notrack=1 (sr_no_track).
- Backend `routers/analytics.py`: Besucher = sha256(Tages-Salt + IP + UA) (Salt nach 2 Tagen gelöscht, keine IP gespeichert); Sessions (30 Min), Hits, Conversions (Kontakt/VKU/Buchung → Quelle der letzten Session ≤6 h). Collections analytics_hits/sessions/conversions/salts, TTL 400 Tage. Admin: GET /api/analytics/summary?start&end, GET /api/analytics/live.
- `core/visit_classify.py` (Quelle/Kanal: Google Ads, Google, Instagram, Facebook, Google Unternehmensprofil, Direkt …; Domain-/Label-genaues Matching), `core/geoip.py` (DB-IP Lite mmdb, wird zur Laufzeit nach backend/data/geo geladen, gitignored; Kantone deutsch + Kürzel).
- Admin Tab „Statistik" (`AnalyticsDashboard.jsx` + `analytics/*`): KPIs mit Vorperiode, Verlauf-Chart (recharts), Herkunft Weg (mit Anfragen) + Kanal-Balken, Herkunft Ort (Kantone mit Wappen/Orte/Länder), Kampagnen-Tabelle, Seiten (Aufrufe/Einstieg), Geräte/Browser/System, Anfragen nach Art, Live-Panel (15 s), Tipps (Google-Ads-URL-Suffix, Unternehmensprofil-, Instagram-Link, notrack).
- Getestet: iteration_73 (Backend 22/22, Frontend 100%). Danach gefixt: ChatGPT/about.com als „X/Twitter" erkannt (Substring), utm ig/fb Kanal, Einstiegsseiten-Titel.
- Offen (Low): Mitternachts-Attribution, Rate-Limit für /track/hit, Kopier-Fehlermeldung, doppelte „Preise"-Zeilen bei Alt-Pfaden, Kampagnen-Tabelle mobil gestapelt.

## Iteration 77 – 2026-11 (Formulare / Fragebögen)
- Admin Menü „Formulare" (`FormsManager.jsx` + `admin/forms/*`): mehrere Formulare, Fragen-Typen Kurzer Text, Langer Text, Auswahl (inkl. Ja/Nein-Vorlage), Mehrfachauswahl, Unterschrift; Pflichtfeld, Hinweis, Reihenfolge, Vorschau, Aktiv-Schalter, Soft-Delete (archived).
- Schüler → Übersicht: Karte „Formulare" (`StudentFormsSection.jsx`) unter AGB: Status Nicht gesendet / Ausstehend / Ausgefüllt, Senden an Schüler:in oder Erziehungsberechtigte:n (Dropdown), Link kopieren, PDF.
- Öffentliche Seite `/formular/:token` (`FormFill.jsx`, `forms/FormRenderer.jsx`, `forms/SignaturePad.jsx`): iPhone/iPad-optimiert (16px Inputs, grosse Tap-Flächen, Finger-Unterschrift mit Pointer-Events, Fortschritt + Absenden-Leiste mit Safe-Area), kein WhatsApp-Button, nicht im Tracking.
- Backend `routers/forms.py`: forms, form_requests (Token 30 Tage, gleicher Link bei erneutem Senden solange ausstehend), atomarer Submit (pending→submitting), PDF via `core/form_pdf.py` (Briefkopf, Antworten, Unterschrift) → S3 + student_documents (Kategorie „form"), Aktivität, Admin-Benachrichtigung. Portal: GET /api/portal/forms → Karte „Offene Formulare" im Schüler-Portal.
- Getestet: iteration_74 (Backend 6/6, Frontend ~97%) + Fixes: abgeschlossenes PDF bleibt sichtbar bei neuem Versand, Mehrfachauswahl-Checkbox eckig, Doppel-Absenden verhindert.
- Offen (Low): inaktive Formulare per API versendbar, Meldung bei gelöschtem Formular-Link, Unterschrift-Bildprüfung, veralteter PDF-Link nach Löschen des Dokuments.

## Iteration 78 – 2026-11 (Formular-Antworten im Admin)
- `GET /api/form-requests/{request_id}` (Admin): Fragen (Snapshot) + Antworten; Unterschrift nur als „unterschrieben".
- Schüler → Übersicht → Formulare: Button „Antworten" klappt `FormAnswersPanel.jsx` auf (Frage/Antwort-Liste, Auswahl als Badge, Mehrfachauswahl als Chips, leere Antworten markiert); bei mehreren Ausfüllungen Umschalter nach Datum.
- Selbst getestet (curl + Screenshot Desktop/Mobil).

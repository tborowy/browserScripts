# AGENTS.md — `facebook/` (FB Power Suite)

Instrukcje i niezmienniki techniczne dla modularnych skryptów Facebooka (`https://www.facebook.com/*`).

## Architektura i kolejność ładowania

Moduły dzielą przestrzeń nazw `window.FBPS`. Kolejność `@require` w [`loader.user.js`](loader.user.js) jest obowiązkowa (`@grant GM_getValue`, `GM_setValue`, `unsafeWindow`):

1. `anti-refresh.js` — `document-start`, używa `unsafeWindow` (z fallbackiem do `window` dla `@grant none`), nadpisuje `visibilityState` / `hidden` na prawdziwym `document` strony i blokuje `visibilitychange`, `blur`, `focus`.
2. `db.js` — rejestruje `window.FBPS.db` (IndexedDB `FBPowerSuiteDB`).
3. `classifier.js` — rejestruje `window.FBPS.classifier` (`getPosts`, `classify`, `extract`).
4. `media-links.js` — rejestruje `window.FBPS.media` (`cleanLinks`, `processVideos`) + globalne śledzenie intencji użytkownika dla wideo.
5. `ui.js` — odczytuje `window.FBPS.{db, classifier, media}`, buduje panel, popup `⚙️`, modal Historii i uruchamia `MutationObserver`.

## DOM i `classifier.js` — niezmienniki

- **Kontener posta:** `[role="main"] [data-virtualized="false"]` zawierający `[data-ad-rendering-role="profile_name"]`, bez `/stories/create/` i bez zagnieżdżonych duplikatów (`!p.parentElement?.closest('[data-virtualized="false"]')`).
  - **Nie używaj** `[role="article"]` (puste placeholdery) ani `[aria-label="Działania dla tego posta"]` (pasuje do widgetów `Osoby, które możesz znać`, `Rolki`, `Relacje`).
- **Reklamy (`ad`):**
  - Facebook renderuje napis `Sponsorowane` w ~13-poziomowym łańcuchu `<svg><use xlink:href="#SvgWml..."/></svg>` z liściem `<text>Sponsorowane</text>`. Rozwijaj go funkcją `resolveSvgUseTexts()` z ochroną przed cyklami (`visited` `Set`).
  - Dodatkowe sygnały: `[data-ad-rendering-role^="cta"]`, `a[aria-label*="Sponsor"]`, `/ads/about`, `ad_id=`, obfuskowane `<span>`.
- **Proponowane (`suggested`):**
  - Teksty `Proponowane dla Ciebie` / `Suggested for you` oraz przyciski `Obserwuj` / `Follow` / `Dołącz` / `Join` **zawężone** do `[data-ad-rendering-role="profile_name"]` i jego `parentElement`.
- **Ekstrakcja:**
  - `author`: pierwszy niepusty `<a>` wewnątrz `[data-ad-rendering-role="profile_name"]` (omija tooltip Meta Verified i `· Obserwuj`).
  - `link`: `cleanPostUrl()` **musi** zachowywać parametry `fbid`, `story_fbid`, `id`, `v`, `set`, `product_id` i odrzucać gołe `/photo/` bez `fbid` — inaczej wszystkie posty zdjęciowe kolidują pod jednym kluczem deduplikacji i są gubione.
  - `text`: preferuje widoczne `story_message` / `message`, potem widoczne `title` / `description` (pomijając `Zdjęcia` / `Photos`), na końcu `[dir="auto"]`; ucina końcowe `… Wyświetl więcej / Zobacz więcej / See more`.

## IndexedDB (`db.js`)

- Baza: `FBPowerSuiteDB`, obecna wersja: **5**, object store'y:
  - `posts` (`keyPath: 'key'`) — historia postów i statystyki.
  - `meta` (`keyPath: 'key'`) — trwałe metadane/fallback ustawień (`getMeta`/`setMeta`). **`db.clear()` czyści wyłącznie `posts`, nigdy `meta`.**
- Indeksy na `posts`: `timestamp`, `type`, złożony `type_timestamp` (`['type', 'timestamp']`), `seenCount`.
- Pola powtórek w rekordzie: `seenCount` (liczba wystąpień między sesjami; stare rekordy bez pola = `1`), `firstSeen` (data pierwszego zobaczenia), `seenAt` (tablica ISO dat wystąpień, maks. 200 ostatnich), a `timestamp` wskazuje ostatnie wyświetlenie (powtórka wraca na górę listy).
- **Migracje zawsze bez utraty danych:** w `onupgradeneeded` używaj `e.target.transaction.objectStore(STORE)`, gdy store już istnieje.
- **Pułapka `localStorage` na Facebooku:** runtime Facebooka okresowo usuwa obce klucze z `window.localStorage`. Dlatego trwałe ustawienia (`prefs`) muszą żyć w pamięci wtyczki Tampermonkey (`GM_getValue` / `GM_setValue`) z fallbackiem do store'a `meta` w IndexedDB; `localStorage` służy wyłącznie jako szybki ciepły cache synchroniczny.
- **Nie wywołuj `db.getAll()` przy starcie `ui.js`** — powoduje to wielosekundowe `"0"` i ładuje całą bazę do RAM. Na starcie używaj `GM_getValue('fb_ps_counts_cache')` / `localStorage` + `db.getCounts()` (statystyki powtórek są liczone kursorem wyłącznie po indeksie `seenCount >= 2`).
- Historia używa stronicowania kursorem `db.getPage({ type, beforeTimestamp, excludeKeys, limit: 30, query })` (obsługuje `type: 'all' | 'organic' | 'suggested' | 'ad' | 'duplicates'`, dokładne `hasMore` przez `limit + 1`, obsługa remisów `timestamp` przez `excludeKeys`). Eksporty `.md` / `.json` używają `db.getAllFiltered()`.

## UI, ramki i Virtual DOM (`ui.js`)

- **Ramki:** rysowane jako nakładka `::after` (`inset: 0`, `border-radius: 12px`, `border: 3px solid`, `z-index: 990`, `pointer-events: none`) z warunkiem `:has([data-ad-rendering-role="profile_name"])`.
  - **Nie zamieniaj na CSS `outline`** — `outline` chowa się pod nieprzezroczystą kartą posta Facebooka (`z-index: 0`) i widać go tylko na rogach.
- **Przyciemnianie:** nakładaj na `[data-fb-type="..."] > div` (`opacity: 0.45`, na `:hover` `0.95`), żeby kolorowa ramka i przyciski akcji (`z-index: 999`) zachowywały pełne nasycenie.
- **Panel i ustawienia:** kompaktowy panel (`Rekl` / `Prop` / `Powt`, `⚙️`, `Historia (N)`) + popup `⚙️` napędzany tablicą `PREF_DEFS` i checkboxami CSS z emoji (`⬜` / `✅`).
- **Historia:** zakładki `all` / `organic` / `suggested` / `ad` / `duplicates` (`🔁 Powtórki`), odznaka `×N` z tooltipem dat wystąpień (`seenAt`), wiersz statystyk powtórek (% wszystkich wyświetleń + rozbicie Org/Prop/Rekl), stała wysokość karty (`ITEM_HEIGHT = 92`, `ITEM_GAP = 6`, `ITEM_STRIDE = 98`, `OVERSCAN = 5`), Virtual DOM ze spacerem i `translateY`, infinite scroll blisko dołu listy oraz kompensacja `scrollTop += ITEM_STRIDE` przy dopisywaniu nowych postów w tle.
- **Detekcja powtórek:** musi być bramkowana przez `sessionSeenKeys`, żeby wirtualizacja DOM Facebooka (scroll góra/dół w tej samej sesji) nie nabijała fałszywych duplikatów; powtórzony post z poprzedniej sesji aktualizuje `timestamp` (wraca na górę), `seenCount` i `seenAt`.
- **Auto-rozwijanie:** obsługuje `Wyświetl więcej`, `Zobacz więcej`, `See more`.

## Wideo i linki (`media-links.js`)

- **Blokada autoplay:** na Facebooku przycisk Play i nakładka sterowania znajdują się poza `vid.parentElement`, a element `<video>` może pojawić się dopiero chwilę po kliknięciu miniatury. Dlatego nie wolno wracać do nasłuchu `pointerdown` tylko na `vid.parentElement`.
  - Aktualne rozwiązanie używa globalnych listenerów `pointerdown` / `click` / `keydown` w fazie capture na `document` z filtrem `e.isTrusted === true`, oknem `1500 ms`, sprawdzaniem `aria-label`, prostokąta `getBoundingClientRect()` oraz przejściem do granic odtwarzacza.
  - Kliknięcia w pasek `.fb-ps-speed` (`1x / 1.5x / 2x`) są ignorowane i nie uruchamiają zapauzowanego filmu.
  - Pilnuj strażnika `!container.querySelector(':scope > .fb-ps-speed')` (brak duplikatów) i `asElement()` (bo `e.target` może być węzłem tekstowym bez `.closest`).
- **Czyszczenie linków:** `cleanLinks()` przepisuje wyłącznie zewnętrzne przekierowania `l.facebook.com` i parametr `fbclid`, nie psując wewnętrznego routingu SPA Facebooka.

## Szybka weryfikacja po zmianach

- `node --check facebook/loader.user.js facebook/anti-refresh.js facebook/db.js facebook/classifier.js facebook/media-links.js facebook/ui.js`
- Dla zmian w `media-links.js` przetestuj też przypadki: autoplay przy scrollowaniu, klik na nakładkę Play obok `<video>`, klik poza wideo (np. „Lubię to”), `isTrusted: false`, montaż nowego `<video>` po kliknięciu oraz klik w `.fb-ps-speed`.
- Przy testach na żywo w przeglądarce nie czyść bez potrzeby bazy `FBPowerSuiteDB` i pamiętaj o ewentualnym cache'u `@require` w Tampermonkey.

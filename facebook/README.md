# FB Power Suite (`facebook/`)

Modularny zestaw narzędzi Tampermonkey dla `https://www.facebook.com/*`.

## Funkcje

- **Blokada autoodświeżania (`anti-refresh.js`)** — nadpisuje `document.visibilityState` / `document.hidden` i zatrzymuje zdarzenia `visibilitychange`, `blur`, `focus` od `document-start`.
- **Trwała historia w IndexedDB (`db.js`)** — przechowuje mijane posty w bazie `FBPowerSuiteDB` (store `posts`) wraz z typem (`organic`, `suggested`, `ad`).
- **Klasyfikator postów (`classifier.js`)** — wybiera kontenery postów (`[data-virtualized="false"]` bez Relacji), klasyfikuje reklamy i posty proponowane oraz wyciąga autora, treść i link.
- **Wideo i linki (`media-links.js`)** — czyści linki z `l.facebook.com` i parametru `fbclid`, blokuje autoplay wideo oraz dodaje przyciski prędkości `1x / 1.5x / 2x`.
- **Interfejs i eksport (`ui.js`)** — kompaktowy panel z licznikami (`Rekl` / `Prop`), popup `⚙️` z niezależnymi przełącznikami ramek, przyciemniania, ukrywania i szerokiego feedu (`900px`), auto-rozwijanie (`Wyświetl więcej` / `Zobacz więcej` / `See more`), przycisk `MD` na poście oraz modal **Historia** z zakładkami filtrowania, stronicowaniem kursorem z IndexedDB, Virtual DOM, statystykami i eksportem do `.md` / `.json`.

## Struktura plików i kolejność ładowania

Pliki muszą być ładowane w dokładnie tej kolejności (`ui.js` korzysta z `window.FBPS.{db, classifier, media}`):

1. `anti-refresh.js` — startuje jako pierwszy na `document-start`
2. `db.js` — rejestruje `window.FBPS.db`
3. `classifier.js` — rejestruje `window.FBPS.classifier`
4. `media-links.js` — rejestruje `window.FBPS.media`
5. `ui.js` — inicjalizuje interfejs, obserwator DOM i skanowanie postów

Plik `loader.user.js` spina wszystkie 5 modułów przez dyrektywy `@require`.

## Instalacja w Tampermonkey (Chrome)

### 1. Instalacja jednym kliknięciem (GitHub Raw) — zalecana

Mając zainstalowane rozszerzenie **Tampermonkey**, otwórz poniższy link **Raw** — przeglądarka automatycznie otworzy ekran instalacji i podepnie aktualizacje z repozytorium:

- https://raw.githubusercontent.com/tborowy/browserScripts/master/facebook/loader.user.js

Pełna zawartość [loader.user.js](loader.user.js):

```javascript
// ==UserScript==
// @name         FB Power Suite (Loader)
// @namespace    https://github.com/tborowy/browserScripts
// @version      0.3.0
// @description  Modular Facebook feed toolkit (anti-refresh, ad/suggested classifier, IndexedDB history, stats, MD/JSON export, video controls, link cleaner)
// @match        https://www.facebook.com/*
// @run-at       document-start
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        unsafeWindow
// @updateURL    https://raw.githubusercontent.com/tborowy/browserScripts/master/facebook/loader.user.js
// @downloadURL  https://raw.githubusercontent.com/tborowy/browserScripts/master/facebook/loader.user.js
// @require      https://raw.githubusercontent.com/tborowy/browserScripts/master/facebook/anti-refresh.js
// @require      https://raw.githubusercontent.com/tborowy/browserScripts/master/facebook/db.js
// @require      https://raw.githubusercontent.com/tborowy/browserScripts/master/facebook/classifier.js
// @require      https://raw.githubusercontent.com/tborowy/browserScripts/master/facebook/media-links.js
// @require      https://raw.githubusercontent.com/tborowy/browserScripts/master/facebook/ui.js
// ==/UserScript==

// Kolejność dyrektyw @require ma znaczenie: ui.js odczytuje moduły
// z window.FBPS.{db, classifier, media} zarejestrowane przez poprzednie pliki.
// Do lokalnego debugowania bez cache CDN podmień prefiks
// https://raw.githubusercontent.com/tborowy/browserScripts/master
// na file:///path/to/browserScripts.
```

### 2. Tryb deweloperski (lokalne pliki `file://`)

Do pracy nad skryptami bez cache'u CDN GitHuba:

1. W Chrome wejdź na `chrome://extensions/` → **Tampermonkey** → **Szczegóły** → włącz **Zezwalaj na dostęp do adresów URL plików** (*Allow access to file URLs*).
2. Utwórz w Tampermonkey skrypt z zawartością `loader.user.js`, usuń linie `@updateURL` / `@downloadURL` i podmień prefiks w `@require` na swoją lokalną ścieżkę:

```javascript
// @require      file:///path/to/browserScripts/facebook/anti-refresh.js
// @require      file:///path/to/browserScripts/facebook/db.js
// @require      file:///path/to/browserScripts/facebook/classifier.js
// @require      file:///path/to/browserScripts/facebook/media-links.js
// @require      file:///path/to/browserScripts/facebook/ui.js
```

3. Zapisz (`Ctrl+S`) i odśwież kartę Facebooka (`F5`).

## Poprawki z debugowania na żywo

- **`classifier.js`:**
  - Wykrywanie reklam przez rozwijanie zagnieżdżonych łańcuchów `<svg><use xlink:href="#SvgWml..."/></svg>` (etykieta `Sponsorowane`) oraz selektor `[data-ad-rendering-role^="cta"]`.
  - Wykrywanie postów proponowanych ograniczone do nagłówka posta (`[data-ad-rendering-role="profile_name"]` i jego kontenera) dla przycisków `Obserwuj` / `Follow` / `Dołącz` / `Join`.
  - `getPosts()` wymaga obecności `[data-ad-rendering-role="profile_name"]` i odrzuca zagnieżdżone duplikaty oraz widgety (`Osoby, które możesz znać`, `Rolki`, `Relacje`).
  - Czysta ekstrakcja autora z pierwszego niepustego `<a>` w `profile_name` (bez tooltipu weryfikacji i `· Obserwuj`).
  - Zachowanie kluczowych parametrów URL (`fbid`, `story_fbid`, `id`, `v`, `set`, `product_id`) w `cleanPostUrl()`, dzięki czemu posty ze zdjęciami nie są gubione jako duplikaty `/photo/`.
- **`media-links.js`:**
  - Naprawione natychmiastowe pauzowanie filmów po kliknięciu Play — blokada autoplay śledzi teraz zaufaną intencję użytkownika (`e.isTrusted`) globalnie w fazie capture na `document` (przyciski Play na Facebooku znajdują się poza `vid.parentElement`, a `<video>` może montować się chwilę po kliknięciu miniatury).
- **`db.js`:**
  - `FBPowerSuiteDB` w wersji **5** (migracja bez utraty danych) ze store'ami `posts` (indeksy `timestamp`, `type`, złożony `type_timestamp` oraz `seenCount` do szybkiego zliczania powtórek kursorem `>= 2`) i `meta` (trwały fallback na ustawienia użytkownika; `db.clear()` czyści wyłącznie `posts`).
  - Lekkie metody `getCounts()` (zwraca także `dupPosts`, `dupTotal`, `dupOrganic`, `dupSuggested`, `dupAd`), `has(key)`, `get(key)`, `getMeta(key)`, `setMeta(key, value)`, stronicowanie kursorem `getPage({ type, beforeTimestamp, excludeKeys, limit: 30, query })` (w tym filtr `type: 'duplicates'`) oraz `getAllFiltered()` na potrzeby pełnego eksportu `.md`/`.json`.
- **`ui.js`:**
  - Trwałe ustawienia (`⚙️`) i cache liczników zapisywane w pamięci wtyczki Tampermonkey (`GM_getValue` / `GM_setValue`) z automatycznym fallbackiem do IndexedDB (`meta` store w `FBPowerSuiteDB` v5) i ciepłym cache'em w `localStorage` (Facebook okresowo czyści obce klucze z `window.localStorage`).
  - Natychmiastowe wyświetlanie liczników w panelu bez mrugnięcia `"0"` (cache z GM / `localStorage` + asynchroniczne odświeżenie z `db.getCounts()` bez ładowania treści postów przy starcie).
  - Pełne 4-stronne ramki jako nakładka `::after` (`border-radius: 12px`, `z-index: 990`) nad kartą posta (wcześniejszy `outline` chował się pod nieprzezroczystą kartą `z-index: 0`): zielona dla postów organicznych (`organic`), bursztynowa dla proponowanych (`suggested`) i czerwona dla reklam (`ad`), z przyciskami `Reklama · Ukryj ✕` / `Proponowane · Ukryj ✕`.
  - Kompaktowy panel w rogu (liczniki `Rekl` / `Prop`, przycisk `⚙️`, `Historia`) oraz wysuwane menu ustawień `⚙️` z przełącznikami checkbox zastąpionymi w CSS przez emoji (`⬜` / `✅`):
    - **Ramki** osobno dla: `Posty`, `Proponowane`, `Reklamy`
    - **Przyciemnianie** (nakładane na treść karty `> div`, więc ramki i przyciski pozostają w pełni wyraźne) osobno dla: `Posty`, `Proponowane`, `Reklamy`
    - **Ukrywanie i układ:** `Ukryj proponowane`, `Ukryj reklamy`, `Szeroki feed (900px)`
  - Okno **Historia** z zakładkami filtrowania (**`Wszystkie / Posty / Proponowane / Reklamy / 🔁 Powtórki`**), formatem daty i godziny (`DD.MM HH:MM`), **wykrywaniem powtórek między sesjami** (jeden wpis z `seenCount`, `firstSeen` i tablicą dat `seenAt` do 200 wystąpień; powtórzony post wskakuje na górę listy, ma odznakę **`×N`** z tooltipem wcześniejszych pojawień oraz liczy się w statystykach i % wyświetleń), **doczytywaniem porcji po 30 wpisów prosto z IndexedDB** (infinite scroll po kursorze) oraz **Virtual DOM** (stała liczba węzłów DOM). Eksporty `.md` i `.json` uwzględniają `seenCount` / `seenAt` i pobierają komplet pasujących wpisów przez `db.getAllFiltered()`.
  - Auto-rozwijanie obejmuje również polski przycisk `Wyświetl więcej`.
  - Panel wyświetla trwałe liczniki z historii (`Rekl: X · Prop: Y`) zamiast liczby aktualnie zamontowanych węzłów DOM.
  - Ponowna klasyfikacja postu wcześniej oznaczonego jako `organic`, jeśli późniejsza hydracja DOM ujawni reklamę lub post proponowany (z aktualizacją wpisu w IndexedDB).

> **Wskazówka (cache Tampermonkey):** Jeśli po zmianach w plikach lokalnych i odświeżeniu strony (`F5`) Tampermonkey nadal uruchamia starą wersję `@require`, w ustawieniach Tampermonkey ustaw **Ustawienia → Zewnętrzne → Interwał aktualizacji: Zawsze** (*Settings → Externals → Update Interval: Always*) lub ponownie zapisz skrypt-loader.

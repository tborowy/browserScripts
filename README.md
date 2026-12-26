# browserScripts

Baza modularnych skryptów użytkowników (Tampermonkey) dla przeglądarki Chrome. Każdy katalog odpowiada jednej stronie internetowej i zawiera moduły `.js`, plik loadera (`loader.user.js`) oraz lokalne `README.md`.

## Struktura repozytorium

```text
browserScripts/
├── AGENTS.md              # Mapa wiedzy dla agentów AI (zasady repozytorium i linki per strona)
├── README.md
└── facebook/
    ├── AGENTS.md          # Niezmienniki DOM, DB, UI i wideo dla FB Power Suite
    ├── README.md          # Dokumentacja i instrukcja dla FB Power Suite
    ├── loader.user.js     # Plik instalacyjny Tampermonkey (GitHub Raw, 1-click install)
    ├── anti-refresh.js    # Blokada autoodświeżania karty
    ├── db.js              # Warstwa IndexedDB v3 (kursory i indeksy)
    ├── classifier.js      # Klasyfikacja postów (organic / suggested / ad)
    ├── media-links.js     # Kontrola wideo i czyszczenie linków
    └── ui.js              # Panel, menu ⚙️, Virtual DOM historii, statystyki, eksport
```

## Jak ładować skrypty w Chrome + Tampermonkey

### Instalacja jednym kliknięciem z GitHuba (Raw) — zalecana do codziennego użycia

Pliki `loader.user.js` zawierają gotowe adresy `https://raw.githubusercontent.com/tborowy/browserScripts/master/...` oraz `@updateURL` / `@downloadURL`. Mając zainstalowane **Tampermonkey**, wystarczy otworzyć link **Raw** do wybranego loadera — rozszerzenie samo zaproponuje instalację i będzie pobierać aktualizacje:

- **FB Power Suite (`facebook/`):** https://raw.githubusercontent.com/tborowy/browserScripts/master/facebook/loader.user.js

```javascript
// @updateURL    https://raw.githubusercontent.com/tborowy/browserScripts/master/<strona>/loader.user.js
// @downloadURL  https://raw.githubusercontent.com/tborowy/browserScripts/master/<strona>/loader.user.js
// @require      https://raw.githubusercontent.com/tborowy/browserScripts/master/<strona>/<plik>.js
```

> Uwaga: zarówno Tampermonkey, jak i CDN GitHuba **cache'ują** zdalne pliki, więc tryb Raw nie jest idealny do szybkiego debugowania na żywo (i wymaga publicznego repozytorium).

### Tryb lokalny (`file://`) — do tworzenia i debugowania

Edycje plików na dysku są widoczne od razu po odświeżeniu strony (`F5`):

1. W Chrome otwórz `chrome://extensions/` → znajdź **Tampermonkey** → kliknij **Szczegóły**.
2. Włącz opcję **Zezwalaj na dostęp do adresów URL plików** (*Allow access to file URLs*).
3. W Tampermonkey utwórz nowy skrypt, wklej zawartość `<strona>/loader.user.js` i podmień prefiks `https://raw.githubusercontent.com/tborowy/browserScripts/master` na `file:///path/to/browserScripts` (Twoja lokalna ścieżka do repozytorium), usuwając tymczasowo `@updateURL` / `@downloadURL`.
4. Zapisz skrypt (`Ctrl+S`) i odśwież docelową stronę.

## Dodawanie nowej strony

1. Utwórz katalog o nazwie serwisu, np. `youtube/` lub `reddit/`.
2. Rozbij logikę na małe moduły `.js` (np. współdzielone przez własną przestrzeń nazw na `window`).
3. Dodaj `loader.user.js` z nagłówkiem `==UserScript==`, `@updateURL`, `@downloadURL` i dyrektywami `@require` wskazującymi na `https://raw.githubusercontent.com/tborowy/browserScripts/master/<strona>/...` w wymaganej kolejności ładowania.
4. Dodaj lokalne `README.md` (dla użytkownika) oraz `<strona>/AGENTS.md` (niezmienniki DOM, storage i pułapki dla agentów AI).
5. Zaktualizuj mapę wiedzy w [`AGENTS.md`](AGENTS.md) oraz drzewo katalogów w tym pliku.

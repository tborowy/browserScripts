# browserScripts

Baza modularnych skryptów użytkowników (Tampermonkey) dla przeglądarki Chrome. Każdy katalog odpowiada jednej stronie internetowej i zawiera moduły `.js`, plik loadera (`loader.user.js`) oraz lokalne `README.md`.

## Struktura repozytorium

```text
browserScripts/
├── README.md
└── facebook/
    ├── README.md          # Dokumentacja i instrukcja dla FB Power Suite
    ├── loader.user.js     # Plik-loader do wklejenia w Tampermonkey
    ├── anti-refresh.js    # Blokada autoodświeżania karty
    ├── db.js              # Warstwa IndexedDB
    ├── classifier.js      # Klasyfikacja postów (organic / suggested / ad)
    ├── media-links.js     # Kontrola wideo i czyszczenie linków
    └── ui.js              # Panel, modal historii, statystyki, eksport, szeroki feed
```

## Jak ładować skrypty w Chrome + Tampermonkey

### Tryb lokalny (`file://`) — zalecany do tworzenia i debugowania

Edycje plików na dysku są widoczne od razu po odświeżeniu strony (`F5`).

1. W Chrome otwórz `chrome://extensions/` → znajdź **Tampermonkey** → kliknij **Szczegóły**.
2. Włącz opcję **Zezwalaj na dostęp do adresów URL plików** (*Allow access to file URLs*).
3. W Tampermonkey utwórz nowy skrypt i wklej zawartość pliku `<strona>/loader.user.js` (korzysta z `@require file:///path/to/browserScripts/...` — podmień `/path/to/browserScripts` na lokalną ścieżkę do repozytorium).
4. Zapisz skrypt (`Ctrl+S`) i odśwież docelową stronę.

### Tryb zdalny (GitHub Raw) — opcjonalny do synchronizacji gotowych wersji

Tampermonkey obsługuje bezpośrednie ładowanie plików z GitHuba przez `https://raw.githubusercontent.com/...`:

```javascript
// @require      https://raw.githubusercontent.com/<user>/<repo>/<branch>/<strona>/<plik>.js
// @updateURL    https://raw.githubusercontent.com/<user>/<repo>/<branch>/<strona>/loader.user.js
// @downloadURL  https://raw.githubusercontent.com/<user>/<repo>/<branch>/<strona>/loader.user.js
```

**Ograniczenia trybu zdalnego:**
- Repozytorium musi być **publiczne** — prywatne repozytoria wymagają nagłówków autoryzacji, których zwykłe `@require` nie obsługuje.
- Zarówno Tampermonkey, jak i CDN GitHuba **cache'ują** zdalne pliki, więc tryb zdalny słabo nadaje się do debugowania na żywo. Lepiej używać lokalnego `file://` podczas pracy nad skryptami, a na zdalne `@require` (najlepiej przypięte do konkretnego tagu lub commita) przełączyć się dopiero dla gotowych wersji.

## Dodawanie nowej strony

1. Utwórz katalog o nazwie serwisu, np. `youtube/` lub `reddit/`.
2. Rozbij logikę na małe moduły `.js` (np. współdzielone przez własną przestrzeń nazw na `window`).
3. Dodaj `loader.user.js` z nagłówkiem `==UserScript==` i dyrektywami `@require` w wymaganej kolejności ładowania.
4. Dodaj lokalne `README.md` opisujące funkcje, konfigurację i znane problemy.
5. Zaktualizuj listę katalogów w tym pliku.

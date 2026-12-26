# AGENTS.md — Mapa wiedzy (`browserScripts`)

Repozytorium modularnych skryptów użytkowników (**Tampermonkey**) w czystym vanilla JS (bez npm i bez bundlera). Każdy katalog odpowiada jednej stronie lub grupie stron i zawiera moduły IIFE współdzielące własną przestrzeń nazw na `window`, spięte plikiem `loader.user.js`.

> **Zasada dla agentów:** zanim zaczniesz modyfikować skrypty dla konkretnej strony, najpierw przeczytaj odpowiadający jej plik `<strona>/AGENTS.md` z tabeli poniżej.

## Mapa wiedzy (per strona / grupa stron)

| Katalog | Dokument dla agenta | Zakres |
| :--- | :--- | :--- |
| `facebook/` | [`facebook/AGENTS.md`](facebook/AGENTS.md) | **FB Power Suite** — selektory DOM, klasyfikator reklam i proponowanych, ramki `::after`, IndexedDB v3 ze stronicowaniem kursorem, Virtual DOM w Historii, blokada autoplay oparta na `e.isTrusted` |

## Zasady ogólne

1. **Repozytorium jest publiczne** (`https://github.com/tborowy/browserScripts`, gałąź `master`):
   - **Nigdy** nie commituj prywatnych ścieżek (`/home/...`), tokenów ani danych osobowych.
   - W przykładach konfiguracji lokalnej używaj wyłącznie `/path/to/browserScripts`.
2. **Plik instalacyjny `<strona>/loader.user.js`:**
   - Musi zawierać gotowe adresy GitHub Raw (`https://raw.githubusercontent.com/tborowy/browserScripts/master/<strona>/...`) oraz dyrektywy `@updateURL` i `@downloadURL`, aby kliknięcie **Raw** na GitHubie od razu instalowało skrypt w Tampermonkey.
   - Przy większych zmianach podbijaj `@version` i utrzymuj dokładną kolejność `@require`.
3. **Styl kodu:**
   - Małe moduły IIFE (`(() => { ... })()`) rejestrujące API w `window.<NAMESPACE>`.
   - Brak zewnętrznych zależności i kroków budowania — pliki muszą działać bezpośrednio w przeglądarce.
4. **Dodawanie nowej strony / grupy stron:**
   - Utwórz katalog `<strona>/` zawierający: moduły `.js`, `loader.user.js`, `README.md` oraz `<strona>/AGENTS.md` (z niezmiennikami DOM, schematami storage i pułapkami).
   - Dopisz nowy wpis do tabeli powyżej i do drzewa katalogów w [`README.md`](README.md).
5. **Weryfikacja przed commitem:**
   - Sprawdź składnię wszystkich zmienionych plików: `node --check <pliki>.js`.
   - Upewnij się, że nie ma prywatnych ścieżek: `grep -rn "/home/" --exclude-dir=.git .`.
   - Commituj i wypychaj wyłącznie na wyraźną prośbę użytkownika.

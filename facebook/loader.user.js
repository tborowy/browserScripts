// ==UserScript==
// @name         FB Power Suite (Loader)
// @namespace    browserScripts/facebook
// @version      0.1.0
// @description  Modular Facebook feed toolkit (anti-refresh, ad/suggested classifier, IndexedDB history, stats, MD/JSON export, video controls, link cleaner)
// @match        https://www.facebook.com/*
// @run-at       document-start
// @grant        none
// @require      file:///path/to/browserScripts/facebook/anti-refresh.js
// @require      file:///path/to/browserScripts/facebook/db.js
// @require      file:///path/to/browserScripts/facebook/classifier.js
// @require      file:///path/to/browserScripts/facebook/media-links.js
// @require      file:///path/to/browserScripts/facebook/ui.js
// ==/UserScript==

// Podmień /path/to/browserScripts na lokalną ścieżkę do repozytorium
// lub na https://raw.githubusercontent.com/tborowy/browserScripts/master.
// Kolejność dyrektyw @require ma znaczenie: ui.js odczytuje moduły
// z window.FBPS.{db, classifier, media} zarejestrowane przez poprzednie pliki.

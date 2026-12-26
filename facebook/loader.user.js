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

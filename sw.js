/* Service worker: lets GS House open instantly and work offline for solo practice.
 * Game files and questions are fetched from the network first (so updates arrive at once),
 * with the saved copy as a fallback. CDN libraries and fonts never change at a given URL,
 * so they are served from the saved copy once fetched.
 */
'use strict';

const CACHE = 'gshouse-v12';
const SHELL = ['./', './index.html', './style.css', './app.js', './sections.js', './manifest.json', './data/index.json',
  './icons/icon-192.png', './icons/icon-512.png', './icons/favicon-32.png', './icons/logo.svg'];

// Every question file, every notes file of the book companion and every syllabus file of the NET
// corner is saved at install too, so the installed app works fully offline for solo practice and reading.
// (List last extended on 30 November 2026: the sealed diamond papers in data/gem/ (paper 3 added), after the GK mock sets
// of data/gkm/ and the maths notes, solved past papers and expected papers of data/mq/. A change in this
// file makes installed copies fetch the list again.)
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE)
    .then((cache) => cache.addAll(SHELL)
      .then(() => fetch('./data/index.json'))
      .then((res) => res.json())
      .then((index) => cache.addAll([
        ...Object.keys(index.sections).map((id) => `./data/${id}.json`),
        ...(index.book || []).map((name) => `./data/book/${name}`), // notes of the book companion
        ...(index.net || []).map((name) => `./data/net/${name}`),   // syllabus files of the NET corner
        ...(index.mq || []).map((name) => `./data/mq/${name}`),     // solved maths papers and their index
        ...(index.gkm || []).map((name) => `./data/gkm/${name}`),   // GK mock sets for UP TGT / PGT and their index
        ...(index.gem || []).map((name) => `./data/gem/${name}`),   // the sealed diamond papers
      ])))
    .catch(() => {})
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === self.location.origin) {
    const key = url.origin + url.pathname; // one saved copy per file, whatever ?room=… says
    // 'no-cache' makes the browser check with the server every time instead of trusting its own
    // HTTP cache, so a new version of the app or of a question file is picked up at once.
    event.respondWith(fetch(url.href, { cache: 'no-cache' })
      .then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((cache) => cache.put(key, copy)); }
        return res;
      })
      .catch(() => caches.match(key).then((hit) => hit || caches.match('./'))));
    return;
  }
  if (url.hostname === 'cdnjs.cloudflare.com' || url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      const copy = res.clone();
      caches.open(CACHE).then((cache) => cache.put(req, copy));
      return res;
    })));
  }
});

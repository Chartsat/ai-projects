// Ένα αυτόνομο αρχείο HTML με το δείγμα, για να δοκιμαστεί το περιβάλλον σε υπολογιστή ή κινητό.
import { readFileSync, readdirSync, writeFileSync } from 'fs';
const d = 'dist/app/'; let css = readFileSync(d + 'app.css', 'utf8').replace(/url\(["']?(fonts\/[^)"']+)["']?\)/g, (m, f) => `url(data:font/woff2;base64,${readFileSync(d + f).toString('base64')})`);
const js = readFileSync(d + 'app.js', 'utf8').replace(/<\/script/g, '<\\/script');
const langs = JSON.stringify(Object.fromEntries(readdirSync('lang').map((f) => [f.slice(0, 2), JSON.parse(readFileSync('lang/' + f, 'utf8'))])));
writeFileSync('dist/preview.html', `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Kyma TV, browser preview</title>
<meta name="claude:search" content="Interactive preview of Kyma TV, a player app for Samsung Tizen televisions, running on invented sample channels, films and series. Dark interface in eight languages with a pink accent: home, channel list, programme guide grid, posters, tidy-up screen for hiding channels, settings. Driven with arrow keys, Enter and Esc, or an on-screen remote.">
<style>${css}
html { width: 100%; height: 100%; background: #000; overflow: hidden; } body { position: absolute; transform-origin: 0 0; }
#pad { position: fixed; left: 0; right: 0; bottom: 0; height: 176px; background: #141316; color: #ABA6B3; font: 500 15px/1.4 Commissioner, sans-serif; display: flex; align-items: center; justify-content: center; gap: 28px; padding: 0 16px; }
#pad button { font: 600 15px Commissioner, sans-serif; color: #F6F4F8; background: #2D2A32; border: 0; border-radius: 6px; width: 54px; height: 48px; cursor: pointer; touch-action: manipulation; -webkit-user-select: none; user-select: none; } #pad button:active { background: #E6297F; } #pad button:focus-visible { outline: 3px solid #fff; }
.dp { display: grid; grid-template-columns: repeat(3, 54px); gap: 4px; } .dp button:nth-child(1) { grid-column: 2; } .dp button:nth-child(2) { grid-column: 1; } .dp button:nth-child(5) { grid-column: 2; } #pad .wide { width: auto; padding: 0 16px; } .sd { display: grid; gap: 4px; } #pad p { max-width: 360px; margin: 0; } @media (max-width: 760px) { #pad p { display: none; } }
</style></head><body>
<div id="ui"><nav id="rail"></nav><main id="screen"></main><div id="clock"></div></div><div id="pui"></div><div id="subs"></div><div id="modal"></div><div id="toasts"></div>
<script>window.KYMA_DEMO = true; window.KYMA_LANGS = ${langs};</script><script>${js}</script>
<script>{
  const pad = document.createElement('div'); pad.id = 'pad';
  const say = { en: ['Sample with invented channels and titles. On a computer: arrow keys, Enter, Esc. Hold Enter to hide or move something.', 'Back', 'Hold OK', 'Guide'], el: ['Δείγμα με επινοημένα κανάλια και τίτλους. Στον υπολογιστή: βελάκια, Enter, Esc. Κράτα το Enter για απενεργοποίηση ή μετακίνηση.', 'Πίσω', 'Κράτα OK', 'Πρόγραμμα'] };
  const label = () => { const w = say[document.documentElement.lang] || say.en; pad.querySelector('p').textContent = w[0]; pad.querySelectorAll('.wide').forEach((b, i) => { b.textContent = w[i + 1]; }); };
  pad.innerHTML = '<p></p><div class="dp"><button data-k="up" aria-label="Up">▲</button><button data-k="left" aria-label="Left">◀</button><button data-k="enter">OK</button><button data-k="right" aria-label="Right">▶</button><button data-k="down" aria-label="Down">▼</button></div><div class="sd"><button class="wide" data-k="back"></button><button class="wide" data-k="hold"></button><button class="wide" data-k="guide"></button></div>';
  new MutationObserver(label).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] }); label();
  document.documentElement.appendChild(pad);
  const fit = () => { const w = innerWidth, h = innerHeight - 176, s = Math.min(w / 1920, h / 1080); document.body.style.transform = 'translate(' + Math.max(0, (w - 1920 * s) / 2) + 'px,' + Math.max(0, (h - 1080 * s) / 2) + 'px) scale(' + s + ')'; };
  addEventListener('resize', fit); fit();
  pad.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b || !window.kyma) return; const a = document.activeElement; let k = b.dataset.k; if (document.querySelector('#modal input') && (k === 'enter' || k === 'back') && a === document.querySelector('#modal input')) k = k === 'enter' ? 'ime-done' : 'ime-cancel'; kyma.app.key(k); b.blur(); });
}</script></body></html>`);

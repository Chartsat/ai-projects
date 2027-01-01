// Ένα αυτόνομο αρχείο HTML με το δείγμα, για να δοκιμαστεί το περιβάλλον σε υπολογιστή ή κινητό.
import { readFileSync, writeFileSync } from 'fs';
const d = 'dist/app/'; let css = readFileSync(d + 'app.css', 'utf8').replace(/url\(["']?(fonts\/[^)"']+)["']?\)/g, (m, f) => `url(data:font/woff2;base64,${readFileSync(d + f).toString('base64')})`);
const js = readFileSync(d + 'app.js', 'utf8').replace(/<\/script/g, '<\\/script');
writeFileSync('dist/preview.html', `<!DOCTYPE html>
<html lang="el"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Kyma TV, δοκιμή στον browser</title>
<meta name="claude:search" content="Interactive preview of Kyma TV, an IPTV app for Samsung Tizen televisions, running on invented sample channels, films and series. Dark interface in Greek with a pink accent: home, channel list, programme guide grid, posters, tidy-up screen for hiding channels, settings. Driven with arrow keys, Enter and Esc, or an on-screen remote.">
<style>${css}
html { width: 100%; height: 100%; background: #000; overflow: hidden; } body { position: absolute; transform-origin: 0 0; }
#pad { position: fixed; left: 0; right: 0; bottom: 0; height: 176px; background: #141316; color: #ABA6B3; font: 500 15px/1.4 Commissioner, sans-serif; display: flex; align-items: center; justify-content: center; gap: 28px; padding: 0 16px; }
#pad button { font: 600 15px Commissioner, sans-serif; color: #F6F4F8; background: #2D2A32; border: 0; border-radius: 6px; width: 54px; height: 48px; cursor: pointer; touch-action: manipulation; -webkit-user-select: none; user-select: none; } #pad button:active { background: #E6297F; } #pad button:focus-visible { outline: 3px solid #fff; }
.dp { display: grid; grid-template-columns: repeat(3, 54px); gap: 4px; } .dp button:nth-child(1) { grid-column: 2; } .dp button:nth-child(2) { grid-column: 1; } .dp button:nth-child(5) { grid-column: 2; } #pad .wide { width: auto; padding: 0 16px; } .sd { display: grid; gap: 4px; } #pad p { max-width: 360px; margin: 0; } @media (max-width: 760px) { #pad p { display: none; } }
</style></head><body>
<div id="ui"><nav id="rail"></nav><main id="screen"></main><div id="clock"></div></div><div id="pui"></div><div id="subs"></div><div id="modal"></div><div id="toasts"></div>
<script>window.KYMA_DEMO = true;</script><script>${js}</script>
<script>{
  const pad = document.createElement('div'); pad.id = 'pad';
  pad.innerHTML = '<p>Δείγμα με επινοημένα κανάλια και τίτλους. Στον υπολογιστή: βελάκια, Enter, Esc. Κράτα το Enter για να αφαιρέσεις κάτι.</p><div class="dp"><button data-k="up" aria-label="Πάνω">▲</button><button data-k="left" aria-label="Αριστερά">◀</button><button data-k="enter">OK</button><button data-k="right" aria-label="Δεξιά">▶</button><button data-k="down" aria-label="Κάτω">▼</button></div><div class="sd"><button class="wide" data-k="back">Πίσω</button><button class="wide" data-k="hold">Κράτα OK</button><button class="wide" data-k="guide">Πρόγραμμα</button></div>';
  document.documentElement.appendChild(pad);
  const fit = () => { const w = innerWidth, h = innerHeight - 176, s = Math.min(w / 1920, h / 1080); document.body.style.transform = 'translate(' + Math.max(0, (w - 1920 * s) / 2) + 'px,' + Math.max(0, (h - 1080 * s) / 2) + 'px) scale(' + s + ')'; };
  addEventListener('resize', fit); fit();
  pad.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b || !window.kyma) return; const a = document.activeElement; let k = b.dataset.k; if (document.querySelector('#modal input') && (k === 'enter' || k === 'back') && a === document.querySelector('#modal input')) k = k === 'enter' ? 'ime-done' : 'ime-cancel'; kyma.app.key(k); b.blur(); });
}</script></body></html>`);

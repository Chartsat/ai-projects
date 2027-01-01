/* ---------- Ετήσιος απολογισμός ---------- */
const ysum = y => C.yearSum(S, y, now), yhas = y => { const r = ysum(y); return r.inc || r.out; };
const ydone = () => { const y = C.year(now) - 1; return C.years(S, now).includes(y) && yhas(y) ? y : null; };
/* τους δύο πρώτους μήνες του χρόνου, μέχρι να τον ανοίξεις */
const yearBanner = () => { const y = ydone(); return view === now && now % 12 < 2 && y && (S.seenYear || 0) < y ? `<button class="ybn" data-a="year" data-y="${y}">${ic('calendar-check')}<span><b>Ο απολογισμός ${y}</b><small>Έσοδα, έξοδα και πού πήγαν</small></span>${ic('chevron-right')}</button>` : ''; };
const ysign = v => (v < 0 ? '−' : '') + C.fmt(Math.abs(v));
const pcent = (a, b) => !b ? '' : a > 0 && a / b < .005 ? '<1%' : Math.round(a / b * 100) + '%';

function yearView() {
  const ys = C.years(S, now), r = ysum(yv), left = r.inc - r.out, full = yv < C.year(now), n = r.months.length, first = n ? r.months[0].m : 0;
  let h = subBar('Απολογισμός', 'subback', r.inc || r.out ? `<button class="ib" data-a="yshare" aria-label="Στείλε τον απολογισμό">${ic('share-2')}</button>` : '');
  h += `<div class="sum calb"><div class="cm"><button class="ib" data-a="ynav" data-d="-1" aria-label="Προηγούμενος χρόνος"${ys.includes(yv - 1) ? '' : ' disabled'}>${ic('chevron-left')}</button><b>${yv}</b><button class="ib" data-a="ynav" data-d="1" aria-label="Επόμενος χρόνος"${ys.includes(yv + 1) ? '' : ' disabled'}>${ic('chevron-right')}</button></div>`;
  if (!r.inc && !r.out) return h + `<p style="padding:.5rem 0 1rem">Δεν έχεις γράψει κάτι για το ${yv}.</p></div>`;
  h += `<p>${left < 0 ? 'Έξοδα πάνω από τα έσοδα' : full ? 'Σου έμειναν' : 'Σου έχουν μείνει ως τώρα'}</p><div class="big num${left < 0 ? ' neg' : ''}">${C.fmt(Math.abs(left))}</div><div class="ln"><span>Έσοδα</span><b class="num">${C.fmt(r.inc)}</b></div><div class="ln"><span>Έξοδα</span><b class="num">${C.fmt(r.out)}${r.inc ? `, ${pcent(r.out, r.inc)}` : ''}</b></div><div class="ln"><span>Έξοδα τον μήνα, κατά μέσο όρο</span><b class="num">${C.fmt(Math.round(r.out / n))}</b></div>`;
  const p = ys.includes(yv - 1) ? ysum(yv - 1) : null; if (p && p.months.length === 12 && n === 12 && p.out) { const d = r.out - p.out; h += `<div class="ln"><span>Έξοδα σε σχέση με το ${yv - 1}</span><b class="num">${d ? (d > 0 ? '+' : '−') + C.fmt(Math.abs(d)) : 'Ίδια'}</b></div>`; }
  h += '</div><div class="sec">'; if (n < 12 && first % 12) h += `<p class="note" style="padding-top:0">Μετράει από τον ${C.acc(first)}, τον πρώτο μήνα που έγραψες.</p>`;

  /* έξοδα μέσα στα έσοδα, μήνα μήνα */
  const top = Math.max(1, ...r.months.map(x => Math.max(x.inc, x.out))), sel = r.months.find(x => x.m === ym) || null, pc = v => v ? Math.max(1.5, v / top * 100).toFixed(2) : 0;
  h += `<p class="lh">Μήνα μήνα</p><div class="list" style="padding:.9rem .9rem .4rem"><div class="lg"><span><i style="background:var(--inc)"></i>Έσοδα</span><span><i style="background:var(--pen)"></i>Έξοδα</span></div><div class="bs yb" role="group" aria-label="Έσοδα και έξοδα ανά μήνα">`;
  for (let k = 0; k < 12; k++) { const x = r.months.find(q => q.m === yv * 12 + k); h += x ? `<button data-a="ybar" data-m="${x.m}" aria-pressed="${x === sel}" aria-label="${C.nom(x.m)}: έσοδα ${C.fmt(x.inc)}, έξοδα ${C.fmt(x.out)}"><span><i class="a" style="height:${pc(x.inc)}%"></i><i class="b" style="height:${pc(x.out)}%"></i></span><em>${SH[k][0]}</em></button>` : `<button disabled><span></span><em>${SH[k][0]}</em></button>`; }
  h += `</div></div><div class="list yt"><div class="yr hd"><span>Μήνας</span><span>Έσοδα</span><span>Έξοδα</span><span>Έμειναν</span></div>${r.months.map(x => `<button class="yr num${x === sel ? ' on' : ''}" data-a="ygo" data-m="${x.m}"><span>${SH[x.m % 12]}</span><span>${C.fmt(x.inc)}</span><span>${C.fmt(x.out)}</span><span class="${x.inc < x.out ? 'neg' : ''}">${ysign(x.inc - x.out)}</span></button>`).join('')}</div>`;

  h += `<p class="lh mh"><span>Έσοδα</span><span class="num">${C.fmt(r.inc)}</span></p><div class="list">${r.salary ? `<div class="row"><span>Μισθός<small>${r.salaryN === 1 ? '1 μήνας' : r.salaryN + ' μήνες'}</small></span><b class="num">${C.fmt(r.salary)}</b></div>` : ''}${r.extras.map(([k, v]) => `<div class="row"><span>${esc(k || 'Έξτρα έσοδα')}</span><b class="num">${C.fmt(v)}</b></div>`).join('')}</div>`;
  const mx = r.cats.length ? r.cats[0][1] : 1;
  h += `<p class="lh mh"><span>Έξοδα ανά κατηγορία</span><span class="num">${C.fmt(r.out)}</span></p><div class="list">${r.cats.map(([id, v]) => { const c = hcat(id); return `<button class="row g-${c.group}" data-a="histc" data-c="${esc(c.id)}"><i class="dot">${ic(c.icon)}</i><span>${esc(c.name)}<small class="num">${esc(pcent(v, r.out))}, ${C.fmt(Math.round(v / n))} τον μήνα</small><i class="hb"><i style="width:${v / mx * 100}%;background:var(--g)"></i></i></span><b class="num">${C.fmt(v)}</b></button>`; }).join('')}</div>`;
  if (r.save || r.inv) h += `<p class="lh">Από όσα έμειναν</p><div class="list">${r.save ? `<div class="row"><span>${r.save < 0 ? 'Πήρες από την αποταμίευση' : 'Πήγαν στην άκρη'}</span><b class="num">${C.fmt(Math.abs(r.save))}</b></div>` : ''}${r.inv ? `<div class="row"><span>${r.inv < 0 ? 'Πήρες από επενδύσεις' : 'Πήγαν σε επενδύσεις'}</span><b class="num">${C.fmt(Math.abs(r.inv))}</b></div>` : ''}</div>`;
  return h + `<button class="btn alt" style="margin-top:1rem" data-a="yshare">${ic('share-2')}Στείλε τον απολογισμό</button></div>`;
}
function yearText(y) {
  const r = ysum(y), L = [`Απολογισμός ${y}`, `Έσοδα ${C.fmt(r.inc)}`, `Έξοδα ${C.fmt(r.out)}`, `${r.inc < r.out ? 'Έλειψαν' : 'Έμειναν'} ${C.fmt(Math.abs(r.inc - r.out))}`];
  L.push('', 'Έσοδα'); if (r.salary) L.push(`Μισθός: ${C.fmt(r.salary)}`); for (const [k, v] of r.extras) L.push(`${k || 'Έξτρα έσοδα'}: ${C.fmt(v)}`);
  L.push('', 'Έξοδα ανά κατηγορία'); for (const [id, v] of r.cats) L.push(`${hcat(id).name}: ${C.fmt(v)} (${pcent(v, r.out)})`);
  if (r.save > 0) L.push('', `Στην άκρη: ${C.fmt(r.save)}`); if (r.inv > 0) L.push(`Επενδύσεις: ${C.fmt(r.inv)}`);
  L.push('', 'Μήνα μήνα (έσοδα, έξοδα, έμειναν)'); for (const x of r.months) L.push(`${C.nom(x.m)}: ${C.fmt(x.inc)}, ${C.fmt(x.out)}, ${ysign(x.inc - x.out)}`);
  return L.join('\n').replace(/\u00a0/g, ' ');
}
Object.assign(A_X, {
  year(d) { yv = +d.y || (now % 12 < 2 && ydone()) || C.year(now); ym = 0; yfrom = sub; sub = 'year'; hc = null; if (yv < C.year(now) && (S.seenYear || 0) < yv) { S.seenYear = yv; write(JSON.stringify(S)); } render(); },
  ynav(d) { yv += +d.d; ym = 0; render(); }, ybar(d) { ym = ym === +d.m ? 0 : +d.m; tick(); render(); },
  ygo(d) { view = +d.m; sub = null; render(); },
  yshare() { const t = yearText(yv); if (N && N.shareText) return N.shareText(t); WEB.copy(t); },
});

/* ---------- Ό,τι έρχεται: για το widget της αρχικής οθόνης ---------- */
function widgetPush() {
  if (!N || !N.widget) return;
  const l = C.upcoming(S, now).slice(0, 80).map(x => { const ren = !x.card && isRen(x.e); return { d: x.d, t: x.card ? 'Κάρτα' : nameOf(x.e), a: x.amt ? C.fmt(x.amt).replace('\u00a0', ' ') : '', k: x.card ? 'card' : x.e.cat + '|' + x.e.note, r: ren }; });
  try { N.widget(JSON.stringify(l)); } catch (e) {}
}

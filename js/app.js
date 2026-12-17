"use strict";

const MESI = ["Gennaio","Febbraio","Marzo","Aprile","Maggio","Giugno","Luglio","Agosto","Settembre","Ottobre","Novembre","Dicembre"];
const MESI_BREVI = ["Gen","Feb","Mar","Apr","Mag","Giu","Lug","Ago","Set","Ott","Nov","Dic"];
const GIORNI = ["Lun","Mar","Mer","Gio","Ven","Sab","Dom"];
const GIORNI_LUNGHI = ["Lunedì","Martedì","Mercoledì","Giovedì","Venerdì","Sabato","Domenica"];
const PREFERITE = ["Ryanair", "Wizz Air"];
const FASCE = ["Economico", "Nella media", "Alto", "Molto alto"];

const ROTTE = {
  "FCO-CTA": { nome: "Roma Fiumicino → Catania", da: "fco", a: "cta", zona: "catania-san-gregorio" },
  "CTA-FCO": { nome: "Catania → Roma Fiumicino", da: "cta", a: "fco", zona: "roma-piazza-bologna" },
};

const stato = { rotta: "FCO-CTA", compagnia: "preferite", mese: null, giorno: null, prezzi: null, storico: [], bnb: null, dal: "", al: "", ospiti: "2", voto: "80" };

/* ---------- utilità ---------- */
const $ = (id) => document.getElementById(id);
const eur = (n) => Math.round(n).toLocaleString("it-IT") + " €";
const pct = (n) => (n > 0 ? "+" : n < 0 ? "−" : "") + Math.abs(n).toFixed(1).replace(".", ",") + "%";
const dataDa = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
const giornoSett = (s) => (dataDa(s).getDay() + 6) % 7;
const dataLunga = (s) => { const d = dataDa(s); return `${GIORNI[giornoSett(s)].toLowerCase()} ${d.getDate()} ${MESI_BREVI[d.getMonth()].toLowerCase()} ${d.getFullYear()}`; };
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const media = (a) => a.reduce((s, x) => s + x, 0) / a.length;
function quantile(arr, p) {
  const s = [...arr].sort((a, b) => a - b), i = (s.length - 1) * p, lo = Math.floor(i), hi = Math.ceil(i);
  return s[lo] + (s[hi] - s[lo]) * (i - lo);
}
const fasciaRelativa = (v, min, max) => { const r = (v - min) / ((max - min) || 1); return r < 0.25 ? 0 : r < 0.5 ? 1 : r < 0.75 ? 2 : 3; };

/* ---------- dati ---------- */
function minimoGiorno(offerte, filtro) {
  let best = null;
  for (const [c, p] of Object.entries(offerte)) {
    if (filtro === "preferite" && !PREFERITE.includes(c)) continue;
    if (filtro !== "tutte" && filtro !== "preferite" && c !== filtro) continue;
    if (best === null || p < best.prezzo) best = { prezzo: p, compagnia: c };
  }
  return best;
}
function serie(rotta = stato.rotta) {
  const g = stato.prezzi.tratte[rotta].giorni;
  return Object.keys(g).sort().map((d) => {
    const m = minimoGiorno(g[d], stato.compagnia);
    return m ? { data: d, prezzo: m.prezzo, compagnia: m.compagnia, offerte: g[d] } : null;
  }).filter(Boolean);
}
function perMese(S) {
  const mappa = {};
  S.forEach((x) => (mappa[x.data.slice(0, 7)] ||= []).push(x.prezzo));
  return Object.keys(mappa).sort().map((m) => ({ mese: m, media: media(mappa[m]), min: Math.min(...mappa[m]) }));
}
function perSettimana(S) {
  const acc = Array.from({ length: 7 }, () => []);
  S.forEach((x) => acc[giornoSett(x.data)].push(x.prezzo));
  return acc.map((a) => (a.length ? media(a) : null));
}
const sigla = (c) => c.replace(/[^A-Za-z]/g, "").slice(0, 3).toUpperCase();

/* ---------- rendering ---------- */
function render() {
  const S = serie();
  const soglie = S.length ? [quantile(S.map((x) => x.prezzo), 0.25), quantile(S.map((x) => x.prezzo), 0.5), quantile(S.map((x) => x.prezzo), 0.75)] : [0, 0, 0];
  const fascia = (p) => (p <= soglie[0] ? 0 : p <= soglie[1] ? 1 : p <= soglie[2] ? 2 : 3);
  const mesi = perMese(S);
  if (!mesi.find((m) => m.mese === stato.mese)) stato.mese = mesi.length ? mesi[0].mese : null;

  renderMeta();
  renderKpi(S, mesi);
  renderMesi(mesi);
  renderCalendario(S, soglie, fascia);
  renderSettimana(S);
  renderTrend();
  renderBest(S, fascia);
  renderBnb();
  renderPiano();
}

function renderMeta() {
  const p = stato.prezzi;
  const d = new Date(p.aggiornato);
  $("meta").textContent = `${ROTTE[stato.rotta].nome} · aggiornato il ${d.toLocaleDateString("it-IT", { day: "numeric", month: "long", year: "numeric" })}`;
  const a = $("alert");
  if (p.esempio) {
    a.hidden = false;
    a.className = "alert";
    a.textContent = "Stai vedendo dati di esempio: i prezzi sono simulati. Collega un'API di voli per avere i prezzi reali (vedi README).";
  } else a.hidden = true;
}

function renderKpi(S, mesi) {
  if (!S.length) { $("kpi").innerHTML = ""; return; }
  const min = S.reduce((a, b) => (b.prezzo < a.prezzo ? b : a));
  const mediaAnno = media(S.map((x) => x.prezzo));
  const economico = mesi.reduce((a, b) => (b.media < a.media ? b : a));
  const caro = mesi.reduce((a, b) => (b.media > a.media ? b : a));
  const nm = (m) => MESI[Number(m.slice(5)) - 1];
  const st = stato.storico.filter((s) => s[stato.rotta]);
  let trend = `<div class="k"><small>Tendenza 30 giorni</small><strong>—</strong><span>Storico non ancora disponibile</span></div>`;
  if (st.length > 1) {
    const ultimo = st[st.length - 1][stato.rotta].media;
    const prima = st[Math.max(0, st.length - 31)][stato.rotta].media;
    const v = ((ultimo - prima) / prima) * 100;
    const dir = Math.abs(v) < 0.5 ? "" : v > 0 ? "up" : "down";
    trend = `<div class="k ${dir}"><small>Tendenza 30 giorni</small><strong>${v > 0 ? "▲" : v < 0 ? "▼" : "•"} ${pct(v)}</strong><span>${dir === "up" ? "Prezzi in aumento" : dir === "down" ? "Prezzi in calo" : "Prezzi stabili"} (tutte le compagnie)</span></div>`;
  }
  $("kpi").innerHTML = `
    <div class="k t0"><small>Prezzo più basso</small><strong>${eur(min.prezzo)}</strong><span>${esc(dataLunga(min.data))} · ${esc(min.compagnia)}</span></div>
    <div class="k"><small>Prezzo medio annuo</small><strong>${eur(mediaAnno)}</strong><span>${esc(etichettaFiltro())}</span></div>
    <div class="k t0"><small>Mese più economico</small><strong>${nm(economico.mese)}</strong><span>media ${eur(economico.media)}</span></div>
    <div class="k t3"><small>Mese più caro</small><strong>${nm(caro.mese)}</strong><span>media ${eur(caro.media)}</span></div>
    ${trend}`;
}
function etichettaFiltro() {
  return stato.compagnia === "tutte" ? "Tutte le compagnie" : stato.compagnia === "preferite" ? "Ryanair e Wizz Air" : stato.compagnia;
}

function renderMesi(mesi) {
  if (!mesi.length) { $("mesi").innerHTML = ""; return; }
  const vals = mesi.map((m) => m.media), min = Math.min(...vals), max = Math.max(...vals);
  $("mesi").style.gridTemplateColumns = `repeat(${mesi.length}, minmax(var(--mcol-min, 0px), 1fr))`;
  $("mesi").innerHTML = mesi.map((m, i) => {
    const f = fasciaRelativa(m.media, min, max);
    const prev = mesi[i - 1];
    let delta = "";
    if (prev) {
      const v = ((m.media - prev.media) / prev.media) * 100;
      if (Math.abs(v) >= 0.5) delta = `<span class="mdelta ${v > 0 ? "up" : "down"}">${v > 0 ? "▲" : "▼"}${Math.abs(Math.round(v))}%</span>`;
      else delta = `<span class="mdelta">=</span>`;
    } else delta = `<span class="mdelta"></span>`;
    const h = Math.max(6, (m.media / max) * 100);
    return `<button type="button" class="mcol t${f}" data-mese="${m.mese}" aria-pressed="${m.mese === stato.mese}" aria-label="${MESI[Number(m.mese.slice(5)) - 1]}: media ${eur(m.media)}, ${FASCE[f]}">
      <span class="mval">${Math.round(m.media)}€</span>
      <span class="mwrap"><span class="mbar" style="height:${h}%"></span></span>
      <span class="mname">${MESI_BREVI[Number(m.mese.slice(5)) - 1]}${i === 0 || m.mese.endsWith("-01") ? `<small>${m.mese.slice(2, 4)}</small>` : ""}</span>${delta}</button>`;
  }).join("");
  $("legenda-mesi").innerHTML = FASCE.map((n, i) => `<li class="t${i}"><i></i>${n}</li>`).join("") + `<li>Colori relativi ai mesi mostrati</li>`;
}

function renderCalendario(S, soglie, fascia) {
  const cal = $("cal");
  if (!stato.mese) { cal.innerHTML = ""; return; }
  const [y, m] = stato.mese.split("-").map(Number);
  $("cal-mese").textContent = `${MESI[m - 1]} ${y}`;
  $("cal-titolo").textContent = `Calendario di ${MESI[m - 1].toLowerCase()}`;
  const tuttiMesi = [...new Set(S.map((x) => x.data.slice(0, 7)))].sort();
  const idx = tuttiMesi.indexOf(stato.mese);
  $("prev").disabled = idx <= 0;
  $("next").disabled = idx >= tuttiMesi.length - 1;

  const perGiorno = Object.fromEntries(S.map((x) => [x.data, x]));
  const primo = new Date(y, m - 1, 1), n = new Date(y, m, 0).getDate();
  const offset = (primo.getDay() + 6) % 7;
  let html = GIORNI.map((g) => `<div class="dow" role="columnheader">${g}</div>`).join("");
  for (let i = 0; i < offset; i++) html += `<div class="day fuori"></div>`;
  for (let d = 1; d <= n; d++) {
    const key = `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    const x = perGiorno[key];
    if (!x) { html += `<div class="day vuoto" role="gridcell"><span class="n">${d}</span></div>`; continue; }
    const f = fascia(x.prezzo);
    html += `<button type="button" class="day t${f}" role="gridcell" data-giorno="${key}" aria-selected="${key === stato.giorno}"
      aria-label="${esc(dataLunga(key))}: ${eur(x.prezzo)} con ${esc(x.compagnia)}, ${FASCE[f]}">
      <span class="n">${d}</span><span class="p">${Math.round(x.prezzo)}€</span><span class="c">${sigla(x.compagnia)}</span></button>`;
  }
  cal.innerHTML = html;

  const [a, b, c] = soglie.map(Math.round);
  $("legenda").innerHTML = [
    `<li class="t0"><i></i>Economico (fino a ${a} €)</li>`,
    `<li class="t1"><i></i>Nella media (${a + 1}–${b} €)</li>`,
    `<li class="t2"><i></i>Alto (${b + 1}–${c} €)</li>`,
    `<li class="t3"><i></i>Molto alto (oltre ${c} €)</li>`,
  ].join("");

  // giorno selezionato: se non è in questo mese, scegli il più economico del mese
  if (!stato.giorno || stato.giorno.slice(0, 7) !== stato.mese || !perGiorno[stato.giorno]) {
    const delMese = S.filter((x) => x.data.startsWith(stato.mese));
    stato.giorno = delMese.length ? delMese.reduce((p, q) => (q.prezzo < p.prezzo ? q : p)).data : null;
    cal.querySelectorAll(".day[data-giorno]").forEach((el) => el.setAttribute("aria-selected", el.dataset.giorno === stato.giorno));
  }
  renderDettaglio(perGiorno[stato.giorno]);
}

function renderDettaglio(x) {
  const box = $("dettaglio");
  if (!x) { box.innerHTML = ""; return; }
  const r = ROTTE[stato.rotta];
  const yymmdd = x.data.slice(2).replace(/-/g, "");
  const link = `https://www.skyscanner.it/trasporti/voli/${r.da}/${r.a}/${yymmdd}/`;
  const ordinate = Object.entries(x.offerte).sort((a, b) => a[1] - b[1]);
  box.innerHTML = `<h4>${esc(GIORNI_LUNGHI[giornoSett(x.data)])} ${dataDa(x.data).getDate()} ${MESI[dataDa(x.data).getMonth()].toLowerCase()} · ${esc(r.nome)}</h4>
    <div class="offers">${ordinate.map(([c, p], i) => `<div class="offer ${i === 0 ? "best-o" : ""}">${PREFERITE.includes(c) ? '<span class="star" title="Compagnia preferita">★</span>' : ""}<span>${esc(c)}</span><b>${eur(p)}</b></div>`).join("")}</div>
    <a class="btn" href="${link}" target="_blank" rel="noopener">Cerca questo giorno su Skyscanner</a>`;
}

function renderSettimana(S) {
  const v = perSettimana(S), validi = v.filter((x) => x !== null);
  if (!validi.length) { $("settimana").innerHTML = ""; return; }
  const min = Math.min(...validi), max = Math.max(...validi);
  $("settimana").innerHTML = v.map((val, i) => {
    if (val === null) return "";
    const f = fasciaRelativa(val, min, max);
    return `<div class="hbar t${f}"><span>${GIORNI[i]}</span><span class="track"><span class="fill" style="width:${Math.max(8, (val / max) * 100)}%"></span></span><b>${Math.round(val)}€</b></div>`;
  }).join("") + `<p class="note">Più economico: <b>${GIORNI_LUNGHI[v.indexOf(min)]}</b>. Più caro: <b>${GIORNI_LUNGHI[v.indexOf(max)]}</b>.</p>`;
}

function renderTrend() {
  const st = stato.storico.filter((s) => s[stato.rotta]);
  const box = $("trend");
  if (st.length < 2) { box.innerHTML = `<p class="empty">Servono almeno due giorni di dati per mostrare l'andamento.</p>`; $("trend-sub").textContent = ""; return; }
  const vals = st.map((s) => s[stato.rotta].media);
  const min = Math.min(...vals), max = Math.max(...vals), W = 600, H = 190, P = 28;
  const x = (i) => P + (i / (vals.length - 1)) * (W - 2 * P);
  const y = (v) => H - P - ((v - min) / ((max - min) || 1)) * (H - 2 * P);
  const linea = vals.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const area = `${linea} L${x(vals.length - 1)},${H - P} L${x(0)},${H - P} Z`;
  const prima = vals[0], ultimo = vals[vals.length - 1], v = ((ultimo - prima) / prima) * 100;
  const f = Math.abs(v) < 0.5 ? 1 : v > 0 ? 3 : 0;
  $("trend-sub").innerHTML = `Prezzo medio nel tempo (tutte le compagnie) · periodo: <span class="chip t${f}">${pct(v)}</span>`;
  const iMin = vals.indexOf(min), iMax = vals.indexOf(max);
  box.innerHTML = `<svg class="trend-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Andamento del prezzo medio: da ${eur(prima)} a ${eur(ultimo)}">
    <path d="${area}" fill="#1d4ed8" opacity=".09"/>
    <path d="${linea}" fill="none" stroke="#1d4ed8" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
    <circle cx="${x(iMin)}" cy="${y(min)}" r="5" fill="#22a45a" stroke="#fff" stroke-width="2"/>
    <circle cx="${x(iMax)}" cy="${y(max)}" r="5" fill="#e03a3a" stroke="#fff" stroke-width="2"/>
    <circle cx="${x(vals.length - 1)}" cy="${y(ultimo)}" r="5" fill="#1d4ed8" stroke="#fff" stroke-width="2"/>
    <text x="${P}" y="${H - 6}" font-size="12" fill="#5a6b80">${dataLunga(st[0].data)}</text>
    <text x="${W - P}" y="${H - 6}" font-size="12" fill="#5a6b80" text-anchor="end">${dataLunga(st[st.length - 1].data)}</text>
    <text x="${Math.min(Math.max(x(iMin), 40), W - 40)}" y="${y(min) + 20}" font-size="12" font-weight="700" fill="#0a5a2b" text-anchor="middle">${eur(min)}</text>
    <text x="${Math.min(Math.max(x(iMax), 40), W - 40)}" y="${y(max) - 10}" font-size="12" font-weight="700" fill="#8f1111" text-anchor="middle">${eur(max)}</text>
  </svg>`;
}

function renderBest(S, fascia) {
  const top = [...S].sort((a, b) => a.prezzo - b.prezzo || a.data.localeCompare(b.data)).slice(0, 8);
  $("best").innerHTML = top.map((x, i) => `<li class="t${fascia(x.prezzo)}"><span class="pos">${i + 1}</span>
    <span class="d">${esc(dataLunga(x.data))}<small>${esc(x.compagnia)}</small></span><b>${eur(x.prezzo)}</b></li>`).join("");
}

function renderBnb() {
  const z = stato.bnb && stato.bnb.zone[ROTTE[stato.rotta].zona];
  if (!z) return;
  $("bnb-titolo").textContent = z.titolo;
  $("bnb-quando").textContent = z.quando;
  const strutture = [...z.strutture].sort((a, b) => (b.voto || 0) - (a.voto || 0) || (a.prezzo_notte || 1e9) - (b.prezzo_notte || 1e9));
  $("bnb-lista").innerHTML = strutture.length ? strutture.map((s) => `<article class="bnb">
      <h3>${esc(s.nome)}</h3>
      ${s.voto ? `<span class="badge">Voto ${String(s.voto).replace(".", ",")}${s.recensioni ? ` · ${s.recensioni} recensioni` : ""}</span>` : `<span class="badge warn">Voto da verificare</span>`}
      ${s.prezzo_notte ? `<strong>da ${eur(s.prezzo_notte)} a notte</strong>` : ""}
      ${s.note ? `<p>${esc(s.note)}</p>` : ""}
      <a class="btn ghost" href="${esc(s.link)}" target="_blank" rel="noopener">Vedi disponibilità</a>
    </article>`).join("") : `<p class="empty">Nessuna struttura salvata per questa zona: usa i link qui sotto per cercare quelle con voto alto e prezzo basso.</p>`;
  $("bnb-cerca").innerHTML = Object.entries(z.cerca).map(([n, u]) => `<a class="btn" href="${esc(u)}" target="_blank" rel="noopener">${esc(n)}</a>`).join("");
  $("bnb-nota").textContent = stato.bnb.nota || "";
}

/* ---------- pianifica il viaggio ---------- */
const inversa = (r) => (r === "FCO-CTA" ? "CTA-FCO" : "FCO-CTA");

function fasceDi(S) {
  if (!S.length) return () => 0;
  const v = S.map((x) => x.prezzo), s = [quantile(v, 0.25), quantile(v, 0.5), quantile(v, 0.75)];
  return (p) => (p <= s[0] ? 0 : p <= s[1] ? 1 : p <= s[2] ? 2 : 3);
}
function piuEconomicoVicino(S, data, raggio = 3) {
  const centro = dataDa(data).getTime();
  let best = null;
  for (const x of S) {
    const diff = Math.round(Math.abs(dataDa(x.data).getTime() - centro) / 86400000);
    if (diff === 0 || diff > raggio) continue;
    if (!best || x.prezzo < best.prezzo) best = x;
  }
  return best;
}
function voloHtml(titolo, rotta, data) {
  const S = serie(rotta), x = S.find((s) => s.data === data);
  if (!x) {
    return `<div class="leg"><small>${titolo}</small><div class="l-d">${esc(ROTTE[rotta].nome)}</div><div class="l-d">${esc(dataLunga(data))}</div>
      <div class="l-s">Nessun prezzo trovato per questo giorno${stato.compagnia === "tutte" ? "" : " con la compagnia scelta"}.</div></div>`;
  }
  const f = fasceDi(S)(x.prezzo), vicino = piuEconomicoVicino(S, data);
  const risparmio = vicino ? x.prezzo - vicino.prezzo : 0;
  return `<div class="leg t${f}"><small>${titolo} · ${FASCE[f]}</small><strong>${eur(x.prezzo)}</strong>
    <div class="l-d">${esc(ROTTE[rotta].nome)}</div><div class="l-d">${esc(dataLunga(data))} · ${esc(x.compagnia)}</div>
    <div class="l-s">${risparmio >= 1 ? `Il ${esc(dataLunga(vicino.data))} costa ${eur(vicino.prezzo)}: ${eur(risparmio)} in meno.` : "Nei 3 giorni vicini non c'è un prezzo più basso."}</div></div>`;
}
function urlBooking(zona, dal, al) {
  const q = new URLSearchParams({
    ss: zona.ricerca, checkin: dal, checkout: al, group_adults: stato.ospiti,
    no_rooms: 1, group_children: 0, nflt: `review_score=${stato.voto}`, order: "price",
  });
  return "https://www.booking.com/searchresults.it.html?" + q.toString();
}
function renderPiano() {
  const box = $("piano-risultato"), { dal, al } = stato;
  if (!dal || !al) { box.innerHTML = `<p class="plan-hint">Scegli la data di andata e quella di ritorno per vedere voli e B&amp;B.</p>`; return; }
  if (al <= dal) { box.innerHTML = `<p class="plan-hint">La data di ritorno deve essere dopo quella di andata.</p>`; return; }
  const r = stato.rotta, ritorno = inversa(r);
  const notti = Math.round((dataDa(al) - dataDa(dal)) / 86400000);
  const citta = r === "FCO-CTA" ? "Catania" : "Roma";
  const a = serie(r).find((x) => x.data === dal), b = serie(ritorno).find((x) => x.data === al);
  const totale = a && b
    ? `<div class="trip-total"><span>Totale voli andata e ritorno</span><b>${eur(a.prezzo + b.prezzo)}</b><span>${notti} ${notti === 1 ? "notte" : "notti"} a ${citta}</span></div>`
    : `<div class="trip-total"><span>${notti} ${notti === 1 ? "notte" : "notti"} a ${citta}</span></div>`;
  const z = stato.bnb && stato.bnb.zone[ROTTE[r].zona];
  const maps = z && z.cerca && z.cerca["Google Maps"];
  const bnb = z ? `<div class="plan-bnb"><h4>${esc(z.titolo)}</h4>
      <p>Dal ${esc(dataLunga(dal))} al ${esc(dataLunga(al))}. Booking si apre con le tue date, ${stato.ospiti} ${stato.ospiti === "1" ? "ospite" : "ospiti"}, voto ${stato.voto / 10}+ e i risultati dal prezzo più basso. Prezzi e disponibilità li vedi lì (qui non posso leggerli); nei filtri di Booking scegli «Bed and breakfast» per vedere solo i B&amp;B.</p>
      <div class="actions"><a class="btn" href="${esc(urlBooking(z, dal, al))}" target="_blank" rel="noopener">Cerca B&amp;B su Booking</a>
      ${maps ? `<a class="btn ghost" href="${esc(maps)}" target="_blank" rel="noopener">Vedi la zona su Google Maps</a>` : ""}</div></div>` : "";
  box.innerHTML = `<div class="legs">${voloHtml("Andata", r, dal)}${voloHtml("Ritorno", ritorno, al)}</div>${totale}${bnb}`;
}
function impostaDate() {
  const date = Object.values(stato.prezzi.tratte).flatMap((t) => Object.keys(t.giorni)).sort();
  if (!date.length) return;
  ["dal", "al"].forEach((id) => { $(id).min = date[0]; $(id).max = date[date.length - 1]; });
}

/* ---------- eventi ---------- */
function collega() {
  $("piano-form").addEventListener("submit", (e) => e.preventDefault());
  $("dal").addEventListener("change", (e) => { stato.dal = e.target.value; if (stato.dal) $("al").min = stato.dal; renderPiano(); });
  $("al").addEventListener("change", (e) => { stato.al = e.target.value; renderPiano(); });
  $("ospiti").addEventListener("change", (e) => { stato.ospiti = e.target.value; renderPiano(); });
  $("voto").addEventListener("change", (e) => { stato.voto = e.target.value; renderPiano(); });
  $("rotta").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-rotta]");
    if (!b) return;
    stato.rotta = b.dataset.rotta;
    stato.giorno = null;
    document.querySelectorAll("#rotta button").forEach((x) => x.setAttribute("aria-pressed", x === b));
    render();
  });
  $("compagnia").addEventListener("change", (e) => { stato.compagnia = e.target.value; stato.giorno = null; render(); });
  $("mesi").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-mese]");
    if (!b) return;
    stato.mese = b.dataset.mese; stato.giorno = null; render();
    $("calendario").scrollIntoView({ behavior: "smooth", block: "start" });
  });
  const sposta = (d) => {
    const mesi = [...new Set(serie().map((x) => x.data.slice(0, 7)))].sort();
    const i = mesi.indexOf(stato.mese) + d;
    if (mesi[i]) { stato.mese = mesi[i]; stato.giorno = null; render(); }
  };
  $("prev").addEventListener("click", () => sposta(-1));
  $("next").addEventListener("click", () => sposta(1));
  $("cal").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-giorno]");
    if (!b) return;
    stato.giorno = b.dataset.giorno;
    document.querySelectorAll("#cal .day[data-giorno]").forEach((el) => el.setAttribute("aria-selected", el === b));
    const x = serie().find((s) => s.data === stato.giorno);
    renderDettaglio(x);
  });
}

function riempiCompagnie() {
  const nomi = new Set();
  Object.values(stato.prezzi.tratte).forEach((t) => Object.values(t.giorni).forEach((o) => Object.keys(o).forEach((c) => nomi.add(c))));
  const opts = [["preferite", "Ryanair + Wizz Air ★"], ["tutte", "Tutte le compagnie"], ...[...nomi].sort().map((n) => [n, n])];
  $("compagnia").innerHTML = opts.map(([v, t]) => `<option value="${esc(v)}">${esc(t)}</option>`).join("");
  $("compagnia").value = stato.compagnia;
}

async function carica(nome, predefinito) {
  try {
    const r = await fetch(`data/${nome}`, { cache: "no-cache" });
    if (!r.ok) throw new Error(r.status);
    return await r.json();
  } catch (e) {
    if (predefinito === undefined) throw e;
    return predefinito;
  }
}

async function avvia() {
  try {
    stato.prezzi = await carica("prezzi.json");
  } catch (e) {
    const a = $("alert");
    a.hidden = false;
    a.className = "alert error";
    a.textContent = "Impossibile leggere data/prezzi.json. Se hai aperto il file con doppio clic, avvia un piccolo server locale (python -m http.server) oppure pubblica il sito su GitHub Pages.";
    return;
  }
  stato.storico = await carica("storico.json", []);
  stato.bnb = await carica("bnb.json", null);
  riempiCompagnie();
  impostaDate();
  collega();
  render();
}
avvia();

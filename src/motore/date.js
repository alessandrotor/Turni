// Le date del motore: solo aritmetica di calendario, nessuna data di oggi.
// Le funzioni per lo schermo (nomi dei mesi, «oggi») stanno in
// `utils/dates.js`, che riesporta queste.

export function getWeekStart(date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  const day = d.getDay(); // 0=Dom, 1=Lun...
  const diff = day === 0 ? -6 : 1 - day; // lunedì
  d.setDate(d.getDate() + diff);
  return d;
}

export function formatDate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseDate(str) {
  const [y, m, d] = str.split('-').map(Number);
  return new Date(y, m - 1, d);
}

// L'app usa la stringa ISO 'YYYY-MM-DD' come chiave e criterio di ordinamento: una data fuori
// formato non combacerebbe con le celle del calendario, quindi si verificano formato e giorno reale.
// Numero progressivo del giorno, per stabilire se due date sono consecutive: passa da Date.UTC e
// non dalla differenza fra `Date` locali (con l'ora legale due giorni consecutivi distano 23 o 25
// ore). Lo usano le serie di giorni lavorati e gli eventi di malattia.
export function dayNumber(iso) {
  return Math.round(
    Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10))) / 86400000,
  );
}

export function isIsoDate(str) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(str ?? ''))) return false;
  const d = parseDate(str);
  return !Number.isNaN(d.getTime()) && formatDate(d) === str;
}

// 'HH:MM' → minuti dalla mezzanotte, oppure null se non è un orario valido.
// Serve a non propagare NaN fino alla UI quando un campo orario è vuoto o
// contiene un formato inatteso (es. import da immagine).
export function parseTime(value) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(value ?? '').trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  return h * 60 + min;
}

export function minutesDiff(startTime, endTime) {
  const start = parseTime(startTime);
  const end = parseTime(endTime);
  if (start === null || end === null) return 0;
  let mins = end - start;
  if (mins < 0) mins += 24 * 60; // turno notturno
  return mins;
}

// ── Il cambio dell'ora ─────────────────────────────────────────────────────
// `minutesDiff` conta gli orari SCRITTI: 22:00–06:00 sono 8 ore. Ma l'ultima domenica
// di ottobre l'orologio torna dalle 03:00 alle 02:00, e quella notte chi fa 22–06 ne
// lavora 9; l'ultima domenica di marzo salta dalle 02:00 alle 03:00, e ne lavora 7.
// Si pagano le ore lavorate davvero (deciso da chi mantiene il progetto, 29/11/2026;
// nessuna busta ancora con una di queste notti). → riscontri/check-ora-legale.mjs
//
// La regola è quella europea, in vigore in Italia dal 1996: i giorni si calcolano,
// non si legge il fuso del dispositivo — il motore non dipende dal browser, e un
// telefono all'estero non deve cambiare la busta.

/** Ultima domenica del mese (0-11) di `anno`, come 'AAAA-MM-GG'. */
function ultimaDomenica(anno, mese) {
  const ultimo = new Date(Date.UTC(anno, mese + 1, 0));
  ultimo.setUTCDate(ultimo.getUTCDate() - ultimo.getUTCDay());
  return ultimo.toISOString().slice(0, 10);
}

/** I due giorni del cambio d'ora di `anno`: { marzo, ottobre }, 'AAAA-MM-GG'. */
export function giorniCambioOra(anno) {
  return { marzo: ultimaDomenica(anno, 2), ottobre: ultimaDomenica(anno, 9) };
}

/**
 * Di quanti minuti il turno vero differisce da quello scritto: +60 se attraversa le
 * 03:00 della notte di ottobre, −60 se attraversa le 02:00–03:00 di quella di marzo,
 * altrimenti 0. Un turno che comincia la sera prima e finisce dopo il cambio conta.
 *
 * `inizio` e `fine` sono i minuti dalla mezzanotte del giorno `data`, con `fine` già
 * oltre le 24 per un turno a cavallo: il cambio cade nel giorno stesso o in quello dopo.
 * @returns {number}
 */
export function scartoCambioOra(data, inizio, fine) {
  if (!isIsoDate(data) || !(fine > inizio)) return 0;
  const anno = Number(data.slice(0, 4));
  const { marzo, ottobre } = giorniCambioOra(anno);
  const giorno = dayNumber(data);
  /** @type {Array<[string, number]>} */
  const cambi = [[ottobre, 60], [marzo, -60]];
  for (const [cambio, scarto] of cambi) {
    const scostamento = (dayNumber(cambio) - giorno) * 1440;
    if (scostamento !== 0 && scostamento !== 1440) continue;
    // Ottobre: l'ora 02:00–03:00 si ripete. Marzo: non esiste. Il turno la attraversa
    // tutta se comincia entro le 02:00 e finisce dalle 03:00 in poi (orario scritto).
    if (inizio <= scostamento + 120 && fine >= scostamento + 180) return scarto;
  }
  return 0;
}

/** Minuti veri fra due orari scritti del giorno `data`, col cambio dell'ora. */
export function minutiVeri(data, startTime, endTime) {
  const scritti = minutesDiff(startTime, endTime);
  const inizio = parseTime(startTime);
  if (!scritti || inizio === null) return scritti;
  return Math.max(0, scritti + scartoCambioOra(data, inizio, inizio + scritti));
}

// Primo giorno del mese di paga: il primo lunedì che cade dentro il mese di
// calendario.
function payrollMonthStart(year, month) {
  // `month` può valere 12 (chiamata sul mese successivo a dicembre): si passa
  // da una Date per normalizzare anno e mese prima di confrontarli.
  const first = new Date(year, month, 1);
  const monday = getWeekStart(first);
  if (monday.getMonth() !== first.getMonth()) monday.setDate(monday.getDate() + 7);
  return monday;
}

// Mese di paga di una data, come 'YYYY-MM'.
export function payrollMonthKey(dateStr) {
  const monday = getWeekStart(parseDate(dateStr));
  return `${monday.getFullYear()}-${String(monday.getMonth() + 1).padStart(2, '0')}`;
}

// Estremi del mese di paga: dal primo lunedì del mese alla domenica che
// precede il primo lunedì del mese successivo.
export function payrollMonthRange(year, month) {
  const start = payrollMonthStart(year, month);
  const next = payrollMonthStart(year, month + 1); // Date normalizza dicembre → gennaio
  const end = new Date(next);
  end.setDate(end.getDate() - 1);
  return { start, end };
}

export function getDaysInMonth(year, month) {
  return new Date(year, month + 1, 0).getDate();
}

// IL MOTORE NON LEGGE L'OROLOGIO: la data di oggi la passa chi chiama. Una
// data presa da sola qui dentro ha già fatto diventare rosso un riscontro il
// primo ottobre, e un motore portato in un'altra app non sa che giorno è.
// → check-confine-motore.mjs
export function richiediOggi(oggi, chi) {
  if (!(oggi instanceof Date) || Number.isNaN(oggi.getTime())) {
    throw new TypeError(`${chi}: serve la data di oggi (oggi: Date)`);
  }
  return oggi;
}

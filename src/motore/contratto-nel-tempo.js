// IL CONTRATTO CAMBIA NEL TEMPO: le ore settimanali che valevano a una certa data, e
// il giorno in cui il rapporto finisce (dicembre 2026, chiesto da chi mantiene il
// progetto). Prima l'app conosceva un contratto solo, quello di oggi: passare da 24 a
// 30 ore riscriveva tutti i mesi già chiusi, e uno stagionale di settembre si vedeva
// prevedere la paga fino a dicembre.
//
// · `previousWeeklyHours`: [{ until: 'YYYY-MM-DD', hours }], come `previousRates`.
//   Il cambio si fa a inizio mese: `until` è l'ultimo giorno di un mese.
// · `contractEndDate`: l'ultimo giorno di lavoro, vuoto se il contratto continua.
//
// Senza nessuno dei due non cambia un centesimo: check-numeri-fermi.mjs.
// Dalla norma, non da una busta: i ratei di 13ª/14ª mese per mese sulle ore di allora, e
// quelli maturati pagati nell'ultimo mese. TFR e ferie residue non si calcolano.
// Il programma paghe, nei mesi PRIMA dell'ultimo, continua a stimare fino a dicembre:
// se conosca la data di fine non lo mostra nessuna busta.
// → riscontri/check-contratto-nel-tempo.mjs

import { formatDate, getDaysInMonth } from './date.js';
import { meseMensilita, dataAssunzione, dataFine, monthAccrues } from './mensilita.js';
import { monthlyBaseGross } from './net.js';

/** @typedef {import('./impostazioni.js').Impostazioni} Impostazioni */

const meta = (anno, mese) => formatDate(new Date(anno, mese, 15));

function storiaOre(settings) {
  const prima = settings?.previousWeeklyHours;
  if (!Array.isArray(prima) || !prima.length) return [];
  return prima.filter((p) => p?.until && Number(p.hours) > 0)
    .sort((a, b) => String(a.until).localeCompare(String(b.until)));
}

/** Le ore settimanali del contratto in vigore quel giorno. */
export function oreSettimanaliAl(data, settings = {}) {
  const p = storiaOre(settings).find((x) => data <= x.until);
  return p ? Number(p.hours) : Number(settings.expectedWeeklyHours) || 0;
}

/**
 * Le impostazioni come valevano quel giorno, per il monte ore e la mensilità
 * (`monthlyContractHours` legge `oreDelPeriodo`). Senza storia, le stesse.
 */
export function impostazioniAl(data, settings = {}) {
  return storiaOre(settings).length ? { ...settings, oreDelPeriodo: oreSettimanaliAl(data, settings) } : settings;
}

export const impostazioniDelMese = (anno, mese, settings = {}) => impostazioniAl(meta(anno, mese), settings);

/** Quanta parte del mese (0..1) sta prima della fine del contratto. */
export function quotaInForza(anno, mese, settings = {}) {
  const fine = dataFine(settings);
  if (!fine) return 1;
  const scarto = (anno - fine.y) * 12 + mese - fine.m;
  if (scarto !== 0) return scarto < 0 ? 1 : 0;
  return Math.min(1, fine.d / getDaysInMonth(anno, mese));
}

/** I giorni del mese che contano per le detrazioni: fino alla fine del contratto, se cade lì. */
export function giorniDelMese(anno, mese, settings = {}) {
  const quota = quotaInForza(anno, mese, settings);
  return quota > 0 ? Math.round(getDaysInMonth(anno, mese) * quota) : getDaysInMonth(anno, mese);
}

/** La mensilità da contratto di un mese preciso: le ore di allora, e zero dopo la fine. */
export function mensileDelMese(anno, mese, settings = {}) {
  return monthlyBaseGross(impostazioniDelMese(anno, mese, settings)) * quotaInForza(anno, mese, settings);
}

/** Mesi dell'anno in forza rispetto alla fine del contratto (12 senza), anche a frazioni. */
export function mesiFinoAllaFine(anno, settings = {}) {
  let n = 0;
  for (let m = 0; m < 12; m += 1) n += quotaInForza(anno, m, settings);
  return n;
}

// I dodici mesi di competenza: luglio–giugno per la 14ª, anno solare per la 13ª.
function mesiMaturati(kind, year, settings) {
  const primo = kind === 'quattordicesima' ? new Date(year - 1, 6, 1) : new Date(year, 0, 1);
  const hire = dataAssunzione(settings.hireDate);
  const fine = dataFine(settings);
  const mesi = [];
  for (let i = 0; i < 12; i += 1) {
    const d = new Date(primo.getFullYear(), primo.getMonth() + i, 1);
    if (monthAccrues(d.getFullYear(), d.getMonth(), hire, fine)) mesi.push(d);
  }
  return mesi;
}

/**
 * Frazione di mensilità aggiuntiva maturata (0..1), in dodicesimi sul periodo di
 * competenza. Assunzione 29/12/2025 → 14ª di giugno 2026 = 6/12. Senza date, 1.
 *
 * @param {'tredicesima'|'quattordicesima'} kind
 * @param {number} year anno in cui la mensilità viene erogata
 * @param {Impostazioni} settings
 */
export function extraMonthAccrual(kind, year, settings = {}) {
  return mesiMaturati(kind, year, settings).length / 12;
}

/**
 * Le mensilità aggiuntive pagate in un mese. Di norma ognuna nel suo; se il contratto
 * finisce prima, i ratei maturati arrivano con l'ultima busta, compresi quelli della
 * 14ª dell'anno dopo (luglio in poi).
 *
 * @returns {{ kind: 'tredicesima'|'quattordicesima', competenza: number, frazione: number, importo: number }[]}
 */
export function mensilitaPagate(anno, mese, settings = {}) {
  const fine = dataFine(settings);
  const esito = [];
  for (const kind of /** @type {const} */ (['quattordicesima', 'tredicesima'])) {
    if (!(kind === 'tredicesima' ? settings.hasTredicesima : settings.hasQuattordicesima)) continue;
    for (const competenza of fine ? [anno, anno + 1] : [anno]) {
      let quando = competenza * 12 + meseMensilita(kind, settings);
      if (fine) quando = Math.min(quando, fine.y * 12 + fine.m);
      if (quando !== anno * 12 + mese) continue;
      const frazione = extraMonthAccrual(kind, competenza, settings);
      if (!(frazione > 0)) continue;
      const importo = storiaOre(settings).length
        ? mesiMaturati(kind, competenza, settings)
          .reduce((t, d) => t + monthlyBaseGross(impostazioniDelMese(d.getFullYear(), d.getMonth(), settings)) / 12, 0)
        : monthlyBaseGross(settings) * frazione;
      esito.push({ kind, competenza, frazione, importo });
    }
  }
  return esito;
}

/** Euro di 13ª/14ª pagati nell'anno fino al mese (0-11) compreso. */
export function importoMensilita(settings, fino, anno) {
  let t = 0;
  for (let m = 0; m <= fino; m += 1) for (const p of mensilitaPagate(anno, m, settings)) t += p.importo;
  return t;
}

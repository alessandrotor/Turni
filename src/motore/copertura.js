// Il resto dell'anno «almeno da contratto», senza contare due volte i turni già
// segnati. Dal mese di oggi in poi ogni mese vale la mensilità da contratto, e
// le ore ORDINARIE segnate in quel mese (ferie comprese) ne coprono una parte:
// si aggiunge solo quella che manca. Le supplementari stanno sopra la mensilità,
// sono già nel maturato e restano lì.
// Prima il resto si contava a giorni di calendario: le ferie del 25–28 novembre,
// già segnate, venivano contate una volta come turni e una come «resto del mese
// da contratto» (~190 € in più a fine novembre 2026). → check-proiezione.mjs
//
// Il FESTIVO LAVORATO sul mensilizzato è pagato fuori dal monte ore (`quotaOrdinaria`
// in pay.js): non copre la mensilità, le sta sopra come le supplementari. Contarlo
// come copertura toglieva dal resto del mese proprio le sue ore: a dicembre 2026,
// con 5 h lavorate l'8 dicembre, la previsione restava 46 € sotto il mese chiuso, e
// lo scalino diceva «~5 h» quando ne restavano 2. → check-copertura-festivo.mjs

import { isMensilizzato } from './ccnl.js';
import { isHoliday } from './holidays.js';
import { isAssenza, tipoTurno, TIPO } from './assenze.js';
import { getRateForDate } from './pay.js';

const delMese = (mensile, m) => (typeof mensile === 'function' ? mensile(m) : mensile);

/**
 * Euro di ore ordinarie già segnate dal mese di `oggi` in poi, ciascun mese al
 * massimo una mensilità.
 * @param {Array} turni quelli contati nel maturato (dopo il montante)
 * @param {object|null} mappa uscita di `computePayByShift`
 * @param {number} anno @param {Date} oggi
 * @param {number|((mese: number) => number)} mensile uguale ogni mese, o mese per mese (contratto-nel-tempo.js)
 * @param {any} [settings] per riconoscere il festivo lavorato del mensilizzato
 * @returns {number|null} null senza mappa: chi chiama torna alla regola a giorni
 */
export function giaCoperto(turni, mappa, anno, oggi, mensile, settings = null) {
  if (!mappa) return null;
  if (anno < oggi.getFullYear()) return 0;
  const da = anno > oggi.getFullYear() ? 0 : oggi.getMonth();
  const perMese = new Array(12).fill(0);
  const fuoriMonte = settings && !settings.onCall && isMensilizzato(settings)
    ? (s) => !isAssenza(s) && isHoliday(s.date, settings) : () => false;
  for (const s of turni || []) {
    if (fuoriMonte(s)) continue;
    const m = Number(String(s.date).slice(5, 7)) - 1;
    const v = mappa[s.id];
    if (!(m >= da && v)) continue;
    // La MALATTIA copre le sue ore per intero, anche quando la paga è ridotta o
    // nulla (carenza): il mese non torna «da contratto» a riempirle. Prima la
    // copertura era il pagato, cioè zero, e il resto del mese le ripagava: due
    // giorni di malattia non pagati a dicembre 2026 non spostavano la stima
    // dell'anno di un euro. Quanto si prende lo decidono CCNL o azienda, ed è
    // nelle impostazioni della malattia (`percentualeAssenza`).
    // → check-proiezione-malattia.mjs
    perMese[m] += tipoTurno(s) === TIPO.MALATTIA
      ? (v.malattiaMinutes || 0) * getRateForDate(s.date, settings || {}) / 60
      : (v.base || 0) - (v.overtimeBase || 0) - (v.straordinarioBase || 0);
  }
  return perMese.reduce((t, e, m) => t + Math.min(delMese(mensile, m), Math.max(0, e)), 0);
}

/**
 * Quanto manca, da contratto, per arrivare a fine anno: i mesi da quello di
 * `oggi` compreso, meno la parte già coperta dai turni.
 * @returns {number}
 */
export function restoDaContratto(anno, oggi, mensile, coperto) {
  let tutto = 0;
  for (let m = anno < oggi.getFullYear() ? 12 : anno > oggi.getFullYear() ? 0 : oggi.getMonth(); m < 12; m += 1) tutto += delMese(mensile, m);
  return Math.max(0, tutto - coperto);
}

// LA PORTA DEL MOTORE: quello che un'altra app importa.
//
//   import { calcolaMese } from './motore/index.js';
//
// Una funzione per la domanda di tutti i giorni — quanto vale questo mese —
// coi suoi ingressi divisi per natura: il contratto, il lavoratore, il
// periodo, il programma paghe, la data di oggi. Il fisco dell'anno lo sceglie
// il motore (`fisco/`). Sotto, le funzioni di sempre per chi vuole i pezzi.
// Come aggiungere un contratto, un anno o un programma paghe: LEGGIMI.md.

import { computePayByShift, calcTotalPay, lordoTurno } from './pay.js';
import { lordoDelMese, projectAnnualIncome, computeAnnualGrossFromShifts } from './net.js';
import { capienzaProgressiva } from './capienza.js';
import { progressiviDellAnno, stimaConguaglio } from './conguaglio.js';
import { nettoDelMeseConPremio } from './premio-risultato.js';
import { richiediOggi } from './date.js';
import { impostazioniDelMese, giorniDelMese } from './contratto-nel-tempo.js';
import { CONTRATTI } from './contratti/index.js';
import { fiscoDellAnno, conFisco } from './fisco/index.js';
import { PROGRAMMI } from './programmi-paghe/index.js';
import { IMPOSTAZIONI } from './impostazioni.js';

/** @typedef {import('./impostazioni.js').Impostazioni} Impostazioni */

/**
 * Dagli ingressi del motore alle impostazioni che le sue funzioni leggono
 * (tutte descritte in impostazioni.js). È l'unico punto in cui i nomi di qui
 * incontrano quelli interni.
 *
 * @param {object} p
 * @param {string} p.contratto codice di un file in `contratti/` ('' = legge)
 * @param {object} p.lavoratore
 * @param {number} p.lavoratore.pagaOraria € lordi all'ora
 * @param {number} p.lavoratore.oreSettimanali ore del contratto
 * @param {number} [p.lavoratore.oreTempoPieno=40] soglia dello straordinario
 * @param {number} [p.lavoratore.giorniLavorativi=6] giorni della settimana di lavoro
 * @param {string} [p.lavoratore.assunzione] 'YYYY-MM-DD' @param {string} [p.lavoratore.fineContratto] 'YYYY-MM-DD' @param {boolean} [p.lavoratore.tempoDeterminato]
 * @param {boolean} [p.lavoratore.tredicesima] @param {boolean} [p.lavoratore.quattordicesima]
 * @param {{supplementare?: number, straordinario?: number, domenicale?: number, festivo?: number, notturno?: number}} [p.lavoratore.maggiorazioni] percentuali IN PIÙ: supplementare,
 *   straordinario, domenicale, festivo, notturno
 * @param {{regionale?: number, comunale?: number}} [p.lavoratore.addizionali] in %
 * @param {number} [p.lavoratore.fondoPensionePct] @param {number} [p.lavoratore.cassaSanitariaEuro]
 * @param {{importo?: number, fino?: string}} [p.lavoratore.montante] { importo, fino: 'YYYY-MM-DD' } lordo dell'anno già pagato
 * @param {string} [p.programmaPaghe] codice di un file in `programmi-paghe/`
 * @param {Impostazioni} [p.altro] impostazioni interne passate così come sono
 */
export function impostazioniDa({ contratto = '', lavoratore = /** @type {any} */ ({}), programmaPaghe, altro = {} }) {
  const l = lavoratore;
  const m = l.maggiorazioni || {};
  return {
    ccnl: contratto,
    hourlyRate: l.pagaOraria,
    expectedWeeklyHours: l.oreSettimanali,
    fullTimeWeeklyHours: l.oreTempoPieno ?? 40,
    workingDaysPerWeek: l.giorniLavorativi ?? 6,
    hireDate: l.assunzione,
    contractEndDate: l.fineContratto,
    tempoDeterminato: !!l.tempoDeterminato,
    hasTredicesima: !!l.tredicesima,
    hasQuattordicesima: !!l.quattordicesima,
    overtimeSurchargePct: m.supplementare ?? 0,
    straordinarioSurchargePct: m.straordinario ?? '',
    sundaySurchargePct: m.domenicale ?? 0,
    holidaySurchargePct: m.festivo ?? 0,
    nightSurchargePct: m.notturno ?? 0,
    addRegionalePct: l.addizionali?.regionale,
    addComunalePct: l.addizionali?.comunale,
    fondoPensionePct: l.fondoPensionePct,
    cassaSanitariaEuro: l.cassaSanitariaEuro,
    priorTaxableIncome: l.montante?.importo,
    priorIncomeDate: l.montante?.fino,
    periodoConteggio: 'calendario',
    programmaPaghe,
    ...altro,
  };
}

/**
 * Quanto vale un mese: paga dei turni, lordo, netto.
 *
 * @param {object} p ingressi di `impostazioniDa`, più:
 * @param {{anno:number, mese:number, turni:Array}} p.periodo `mese` da 0 a 11;
 *   `turni` di tutto l'anno (le settimane a cavallo e il progressivo li usano)
 * @param {Date} p.oggi la data di oggi: il motore non legge l'orologio
 * @returns {{paga:object, lordo:object, netto:object, impostazioni:object}}
 */
export function calcolaMese({ periodo, oggi, ...ingressi }) {
  richiediOggi(oggi, 'calcolaMese');
  const { anno, mese, turni = [] } = periodo;
  const impostazioni = conFisco(impostazioniDa(/** @type {any} */ (ingressi)), anno);
  const payMap = computePayByShift(turni, impostazioni);
  const chiave = `${anno}-${String(mese + 1).padStart(2, '0')}`;
  const delMese = turni.filter((t) => String(t.date).startsWith(chiave));
  const paga = calcTotalPay(delMese, impostazioni, turni, payMap);
  const lordo = lordoDelMese(paga?.total, anno, mese, impostazioni);
  const progressivo = progressiviDellAnno({ anno, allShifts: turni, settings: impostazioni, payMap, oggi })[mese];
  const capienza = capienzaProgressiva(lordo.lordo - lordo.premioMese, impostazioni, progressivo);
  const netto = nettoDelMeseConPremio(lordo, impostazioniDelMese(anno, mese, impostazioni), giorniDelMese(anno, mese, impostazioni), anno, capienza);
  return { paga, lordo, netto, impostazioni };
}

// I pezzi, per chi li vuole uno per uno.
export {
  computePayByShift, calcTotalPay, lordoTurno, lordoDelMese, projectAnnualIncome,
  computeAnnualGrossFromShifts, stimaConguaglio, CONTRATTI, fiscoDellAnno, PROGRAMMI, IMPOSTAZIONI,
};

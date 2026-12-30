// La capienza del trattamento integrativo, mese per mese: sul PROGRESSIVO.
//
// Sotto i 15.000 il trattamento spetta solo se c'è IRPEF da compensare (imposta lorda oltre la
// detrazione da lavoro meno 75 €, DL 3/2020 art. 1). Il programma paghe ragiona sul progressivo
// dell'anno: la base è la MEDIA dei mesi con un lordo (compreso questo), riportata a dodici mesi;
// il primo mese lo concede (il conto vero lo fa il conguaglio). La soglia dei 1.250 € al mese
// resta sul mese (check-ti-mensile).
//
// Indicato da chi mantiene il progetto, NON ancora riscontrato su una busta. → check-ti-capienza.mjs

import { redditoComplessivo, irpefLorda, detrazioneLavoro, nettoDelMese } from './net.js';
import { fiscoDi } from './fisco/index.js';
import { programmaPaghe } from './programmi-paghe/index.js';
import { dataFine } from './mensilita.js';

/** @typedef {import('./impostazioni.js').Impostazioni} Impostazioni */

// Quota dell'anno coperta dal rapporto (giorni/365), dalle date nelle
// impostazioni: serve a rapportare all'intero anno il reddito presunto
// quando si sceglie la fascia dell'indennità L. 207/2024 (art. 1 c. 5).
// Deve coprire gli STESSI mesi del presunto (programmi-paghe/): quello arriva a
// dicembre anche con una data di fine, e si ferma alla fine vera solo nell'ultimo
// mese. Dividerlo prima per i soli mesi del contratto lo annualizzava due volte.
// Senza anno o mese nel progressivo il presunto è già su dodici mesi: vale 1.
// → check-rapporti-parziali.mjs
function quotaRapporto(settings, progressivo) {
  const anno = progressivo?.anno;
  const mese = progressivo?.mese;
  if (!Number.isInteger(anno) || !Number.isInteger(mese)) return 1;
  const giorno = (iso) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
    return m ? Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
  };
  const inizioAnno = Date.UTC(anno, 0, 1);
  const fineAnno = Date.UTC(anno, 11, 31);
  const assunzione = giorno(settings.hireDate);
  const f = dataFine(settings);
  const fine = f && anno * 12 + mese >= f.y * 12 + f.m ? giorno(settings.contractEndDate) : null;
  // Senza la data di assunzione si parte dal primo mese con un lordo (`inizio`):
  // il presunto è fatto di quei mesi soli, e il conguaglio conta quei giorni. Dal
  // 1° gennaio, chi non ha scritto la data vedeva ~107 € da restituire inventati.
  const inizio = assunzione ?? (progressivo.inizio > 0 ? Date.UTC(anno, progressivo.inizio, 1) : inizioAnno);
  const da = Math.max(inizio, inizioAnno);
  const a = fine != null && fine < fineAnno ? fine : fineAnno;
  const giorni = Math.round((a - da) / 86400000) + 1;
  return Math.min(1, Math.max(0, giorni / 365));
}

/**
 * @param {number} lordoMese lordo del mese
 * @param {Impostazioni} settings
 * @param {{lordo:number, mesi:number, mese?:number, anno?:number, inizio?:number}|null} progressivo lordo e
 *   numero dei mesi dell'anno PRIMA di questo, e l'indice 0-11 di questo (da
 *   `progressiviDellAnno` in conguaglio.js)
 * @returns {{capiente:boolean, media:number|null, lordoPresunto:number|null, quotaRapporto:number}}
 *   `media` è il lordo mensile su cui si è deciso, `null` il primo mese,
 *   concesso senza conti; `lordoPresunto` da `lordoPresuntoAnno`;
 *   `quotaRapporto` è la frazione d'anno del rapporto (1 se tutto l'anno).
 */
export function capienzaProgressiva(lordoMese, settings = {}, progressivo = null) {
  const mesi = Number(progressivo?.mesi) || 0;
  const lordoPresunto = lordoPresuntoAnno(lordoMese, settings, progressivo);
  const quota = quotaRapporto(settings, progressivo);
  if (mesi === 0 && programmaPaghe(settings).primoMeseConcesso) {
    return { capiente: true, media: null, lordoPresunto, quotaRapporto: quota };
  }
  const media = ((Number(progressivo?.lordo) || 0) + (Number(lordoMese) || 0)) / (mesi + 1);
  const reddito = redditoComplessivo(media * 12, settings);
  return {
    capiente: irpefLorda(reddito, fiscoDi(settings)) > detrazioneLavoro(reddito, fiscoDi(settings)) - fiscoDi(settings).TI_CAPIENZA_SCONTO,
    media: Math.round(media * 100) / 100,
    lordoPresunto,
    quotaRapporto: quota,
  };
}

/**
 * Il LORDO PRESUNTO dell'anno, su cui il datore decide ogni mese trattamento
 * integrativo e detrazioni. Come lo stima dipende dal programma paghe: la
 * regola sta nel suo file in `programmi-paghe/`.
 *
 * @returns {number|null} `null` senza l'indice del mese: si torna a lordo × 12.
 */
export function lordoPresuntoAnno(lordoMese, settings = {}, progressivo = null) {
  return programmaPaghe(settings).lordoPresuntoAnno(lordoMese, settings, progressivo);
}

/**
 * Il netto del mese col tratt. integrativo FORZATO presente o assente: la simulazione del suo
 * riquadro nel netto (NetPillole.jsx). Cambia SOLO quella riga (forzare la decisione mensile
 * spostava anche la fascia delle detrazioni). La quota è quella della busta: 1.200 € sui giorni
 * del mese, troncata. → check-ti-capienza.mjs
 */
export function nettoSimulandoTi(lordoMese, settings, giorniMese, extraMese, capienza, presente) {
  return simulaTi(nettoDelMese(lordoMese, settings, giorniMese, extraMese, capienza), giorniMese, presente, settings);
}

/** Lo stesso, partendo da un netto già calcolato (anche col premio di risultato). */
export function simulaTi(vero, giorniMese, presente, impostazioni = {}) {
  const T = fiscoDi(impostazioni);
  const quota = presente ? programmaPaghe(impostazioni).quota(T.TI_MASSIMO * (giorniMese / 365)) : 0;
  const delta = quota - vero.trattamentoIntegrativo;
  return {
    ...vero,
    trattamentoIntegrativo: quota,
    bonus: Math.round((vero.bonus + delta) * 100) / 100,
    net: Math.round((vero.net + delta) * 100) / 100,
  };
}

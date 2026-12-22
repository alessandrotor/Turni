// Mesi (indice 0-11) in cui arrivano le mensilità aggiuntive.
export const EXTRA_MONTHS = {
  quattordicesima: 5,  // giugno
  tredicesima: 11,     // dicembre
};

/**
 * Il mese (0-11) in cui arriva una mensilità, per QUESTO lavoratore. Di norma
 * quello di `EXTRA_MONTHS`; ma c'è chi la 13ª la riceve a novembre (busta di
 * novembre 2026, datore del progetto) e lo dice in Impostazioni con
 * `meseTredicesima: 10`. Solo novembre o dicembre: altro non si è visto.
 * Chi non lo imposta resta a dicembre, come prima. → check-tredicesima-novembre.mjs
 *
 * @param {'tredicesima'|'quattordicesima'} kind
 * @param {{meseTredicesima?: number|string}} [settings]
 */
export function meseMensilita(kind, settings = {}) {
  if (kind === 'tredicesima' && Number(settings?.meseTredicesima) === 10) return 10;
  return EXTRA_MONTHS[kind];
}

/** @param {string} [iso] data di assunzione 'YYYY-MM-DD' @returns {{y:number,m:number,d:number}|null} */
export function dataAssunzione(iso) {
  const raw = String(iso || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return null;
  return { y: Number(raw.slice(0, 4)), m: Number(raw.slice(5, 7)) - 1, d: Number(raw.slice(8, 10)) };
}

/** L'ultimo giorno del contratto (`contractEndDate`), o null se continua. */
export const dataFine = (settings) => dataAssunzione(settings?.contractEndDate);

// Un mese matura il rateo solo se in forza per almeno 15 giorni (regola CCNL).
export function monthAccrues(year, monthIndex, hire, fine = null) {
  const mese = year * 12 + monthIndex;
  let primo = 1;
  let ultimo = new Date(year, monthIndex + 1, 0).getDate();
  if (hire) {
    const h = hire.y * 12 + hire.m;
    if (mese < h) return false;
    if (mese === h) primo = hire.d;
  }
  if (fine) {
    const f = fine.y * 12 + fine.m;
    if (mese > f) return false;
    if (mese === f) ultimo = Math.min(ultimo, fine.d);
  }
  return ultimo - primo + 1 >= 15;
}

/**
 * I dodici ratei di una mensilità aggiuntiva, mese per mese, visti da `oggi`:
 * quali sono già maturati, quale sta maturando, quali no. Un mese matura con
 * 15 giorni in forza, quindi quello in corso diventa «maturato» dal 15° giorno
 * in forza, non a fine mese. Serve a dire che la 13ª di dicembre è già quasi
 * tutta acquisita: undici dodicesimi sono di gennaio–novembre.
 * Somma dei maturati a periodo finito = `extraMonthAccrual` × 12.
 * → riscontri/check-ratei.mjs
 *
 * @param {'tredicesima'|'quattordicesima'} kind
 * @param {number} anno anno in cui la mensilità viene erogata
 * @param {{hireDate?: string}} settings
 * @param {Date} oggi
 * @returns {{ mesi: {anno:number, mese:number, stato:'maturato'|'in corso'|'da maturare'|'non matura'}[], maturati: number }}
 */
export function rateiMensilita(kind, anno, settings, oggi) {
  const hire = dataAssunzione(settings?.hireDate);
  const inizioAnno = kind === 'quattordicesima' ? anno - 1 : anno;
  const inizioMese = kind === 'quattordicesima' ? 6 : 0;
  const o = { y: oggi.getFullYear(), m: oggi.getMonth(), d: oggi.getDate() };
  const mesi = [];
  for (let i = 0; i < 12; i += 1) {
    const a = inizioAnno + Math.floor((inizioMese + i) / 12);
    const m = (inizioMese + i) % 12;
    let stato;
    if (!monthAccrues(a, m, hire, dataFine(settings))) stato = 'non matura';
    else if (a < o.y || (a === o.y && m < o.m)) stato = 'maturato';
    else if (a === o.y && m === o.m) {
      const primo = hire && hire.y === a && hire.m === m ? hire.d : 1;
      stato = o.d - primo + 1 >= 15 ? 'maturato' : 'in corso';
    } else stato = 'da maturare';
    mesi.push({ anno: a, mese: m, stato });
  }
  return { mesi, maturati: mesi.filter((x) => x.stato === 'maturato').length };
}

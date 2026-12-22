// Lo scalino dei 15.000 in ORE: quante ne puoi ancora fare tenendo il tratt.
// integrativo, quante ne servono per uscire dalla buca, e la curva del netto ora
// per ora che il riquadro disegna (dicembre 2026, scelto sul mockup «D» con chi
// mantiene il progetto: «si capisca quante ore servono per uscire dallo scalino»).
//
// Non è un conto nuovo: ogni punto è `calcNetAnnual` sul lordo previsto più le
// ore in più, pagate come `margineInOre` (supplementari, con la maggiorazione).
// La soglia e il pareggio sono quelli di `costoSoglia`. → check-scalino-ore.mjs

import { calcNetAnnual } from './net.js';
import { costoSoglia } from './restituzione.js';
import { calcShiftMinutes } from './pay.js';
import { tipoTurno, TIPO, isAssenza } from './assenze.js';
import { isHoliday } from './holidays.js';
import { isMensilizzato } from './ccnl.js';
import { formatDate } from './date.js';
import { oreSettimanaliAl } from './contratto-nel-tempo.js';

/** Quanto vale in lordo un'ora in più: la paga con la maggiorazione dei supplementari. */
export function lordoOraInPiu(settings = {}) {
  const paga = Number(settings.hourlyRate) || 0;
  const magg = Number.isFinite(Number(settings.overtimeSurchargePct)) ? Number(settings.overtimeSurchargePct) : 0;
  return paga > 0 ? paga * (1 + magg / 100) : 0;
}

/**
 * Lo scalino visto da `proiezioneAnnua`, in ore in più da oggi a fine anno.
 *
 * Restituisce `null` quando non c'è niente da disegnare: senza paga oraria,
 * senza scalino (`perditaMax` zero), o già oltre il pareggio.
 *
 * @returns {null | {
 *   oreSoglia: number,   // ore intere che stanno ANCORA sotto la soglia (0 se già sopra)
 *   orePari: number,     // ore intere per tornare in pari (arrotondate in su)
 *   xSoglia: number, xPari: number,  // le stesse, esatte, per il disegno
 *   livelloPari: number, // netto in più al pari, rispetto a oggi (euro)
 *   perdita: number,     // la caduta alla soglia (`perditaMax`)
 *   oreSettimana: number|null, // ore «in più» = oltre queste, a settimana (null a chiamata)
 *   punti: {ore: number, netto: number}[],  // netto in più dopo `ore` ore
 *   oraPerOra: {ore: number, netto: number}[],  // netto dell'anno in più dopo ogni ora intera
 *   perditaOraPerOra: {ore: number, netto: number}[],  // netto rispetto a fermarsi alla soglia, oltre la soglia
 *   ancora: null | ReturnType<typeof oreAncora>,  // il totale che resta, con turni e oggi
 * }}
 */
export function scalinoInOre(proiezioneAnnua, settings = {}, costo = null, { turni = null, oggi = null } = {}) {
  const c = costo || costoSoglia(settings);
  const ora = lordoOraInPiu(settings);
  const g = Math.max(0, Number(proiezioneAnnua) || 0);
  if (!(ora > 0) || !(c.perditaMax > 0) || c.pareggio === null || g >= c.pareggio) return null;

  const netto = (lordo) => calcNetAnnual(lordo, settings).net;
  const base = netto(g);
  const xSoglia = Math.max(0, (c.tetto - g) / ora);
  const xPari = (c.pareggio - g) / ora;
  const oreMax = Math.max(xPari * 1.3, xPari + 3);

  // Una quarantina di punti, più i due ai lati dello scalino: la caduta è
  // verticale, e campionando a passo fisso diventerebbe una discesa.
  const ore = [];
  for (let i = 0; i <= 40; i++) ore.push((oreMax * i) / 40);
  if (g <= c.tetto) ore.push(xSoglia, (c.tetto + 1 - g) / ora);
  ore.push(xPari);
  const punti = [...new Set(ore)].sort((a, b) => a - b)
    .map((h) => ({ ore: h, netto: Math.round((netto(g + h * ora) - base) * 100) / 100 }));

  return {
    oreSoglia: g <= c.tetto ? Math.floor(xSoglia) : 0,
    orePari: Math.ceil(xPari),
    xSoglia,
    xPari,
    livelloPari: Math.round((c.nettoTetto - base) * 100) / 100,
    perdita: c.perditaMax,
    // Le ore dentro il contratto sono già nella mensilità (il monte ore): un turno
    // in più dentro le 24 non sposta la busta. Il riquadro lo deve dire, perché
    // «~5 h» si leggeva come «ancora 5 h di turni» (dicembre 2026).
    oreSettimana: settings.onCall ? null : (Number(settings.expectedWeeklyHours) > 0 ? Number(settings.expectedWeeklyHours) : null),
    punti,
    // Ora per ora, a ore intere: il netto dell'anno in più o in meno rispetto a
    // oggi con N ore oltre il contratto (10/12/2026, chiesto da chi mantiene il
    // progetto: «mostrare ogni ora quanto fa recuperare»). → check-scalino-ore.mjs
    oraPerOra: Array.from({ length: Math.ceil(oreMax) }, (_, i) => i + 1)
      .map((h) => ({ ore: h, netto: Math.round(netto(g + h * ora) - base) })),
    // Oltre la soglia, ora per ora: quanto si perde ancora rispetto a fermarsi
    // appena sotto (11/12/2026, chiesto da chi mantiene il progetto: le barre
    // «verso il basso» che si accorciano ora dopo ora, fino al pari). Dalla prima
    // ora intera oltre la soglia (o da oggi, se la si è già passata) a due ore
    // dopo il pari. → check-scalino-ore.mjs
    perditaOraPerOra: Array.from(
      { length: Math.ceil(xPari) + 2 - (g >= c.tetto ? 0 : Math.floor(xSoglia) + 1) + 1 },
      (_, i) => i + (g >= c.tetto ? 0 : Math.floor(xSoglia) + 1),
    ).map((h) => ({ ore: h, netto: Math.round(netto(g + h * ora) - c.nettoTetto) })),
    ancora: turni && oggi && g <= c.tetto ? oreAncora(turni, settings, oggi, xSoglia) : null,
  };
}

/**
 * «Da oggi a fine anno puoi lavorare ancora ~N h» (dicembre 2026, mockup «E» scelto da
 * chi mantiene il progetto: «dire solo quante ore puoi lavorare»).
 *
 * Il totale è lo spazio che resta sotto le ore del contratto in ogni settimana da
 * quella di oggi a quella del 31 dicembre, più il margine in supplementari della
 * soglia (`xSoglia`). Le ore dentro il contratto sono già nella mensilità (il monte
 * ore), quindi non spostano il lordo previsto; quelle oltre, a settimana, sì.
 * Per questo il totale vale con una condizione, che chi lo mostra deve scrivere:
 * nessuna settimana oltre il contratto di più del margine, in tutto.
 *
 * Non riempiono le ore della settimana (come in `computePayByShift`): la festività
 * non lavorata e il festivo lavorato, pagato a parte. Le ferie sì.
 * Solo per il mensilizzato: altrove ogni ora ordinaria è pagata e sposta il lordo.
 *
 * @returns {null | { ore: number, margine: number, segnateMese: number,
 *   ultimoMese: boolean }} ore e margine esatti, in ore; `segnateMese` sono le ore
 *   segnate nel mese di oggi, come le somma la barra del mese; `ultimoMese` vero a
 *   dicembre, quando «ancora» e «a fine mese» sono la stessa cosa.
 * → check-scalino-ore.mjs
 */
export function oreAncora(turni, settings, oggi, margine) {
  const sett = Number(settings.expectedWeeklyHours) || 0;
  if (!(sett > 0) || settings.onCall || !isMensilizzato(settings)) return null;
  const anno = oggi.getFullYear();
  const ultimo = `${anno}-12-31`;
  // Se il contratto finisce prima, lo spazio si ferma lì.
  const scade = String(settings.contractEndDate || '');
  const fine = scade && scade < ultimo ? scade : ultimo;
  const nonRiempie = (t) => tipoTurno(t) === TIPO.FESTIVITA || (!isAssenza(t) && isHoliday(t.date, settings));
  let spazio = 0;
  let lunedi = new Date(anno, oggi.getMonth(), oggi.getDate() - ((oggi.getDay() + 6) % 7));
  while (formatDate(lunedi) <= fine) {
    const dal = formatDate(lunedi);
    const al = formatDate(new Date(lunedi.getFullYear(), lunedi.getMonth(), lunedi.getDate() + 6));
    let minuti = 0;
    for (const t of turni) if (t.date >= dal && t.date <= al && !nonRiempie(t)) minuti += calcShiftMinutes(t);
    spazio += Math.max(0, oreSettimanaliAl(dal, settings) * 60 - minuti);
    lunedi = new Date(lunedi.getFullYear(), lunedi.getMonth(), lunedi.getDate() + 7);
  }
  const mese = formatDate(oggi).slice(0, 7);
  const segnate = turni.filter((t) => String(t.date).slice(0, 7) === mese)
    .reduce((m, t) => m + calcShiftMinutes(t), 0);
  return { ore: spazio / 60 + margine, margine, segnateMese: segnate / 60, ultimoMese: oggi.getMonth() === 11 };
}

/**
 * Lo stesso scalino visto in LORDO dell'anno, per la finestra «Ci perdo?» (dicembre
 * 2026), che chiede un lordo e non ore: la curva del netto attorno alla soglia e
 * dove sta `lordo`. La finestra mostra solo l'intorno dello scalino (largo 200 €
 * su 16.000 non si vedrebbe): chi sta fuori si segna sul bordo, con `fuori`.
 *
 * @returns {null | { da: number, a: number, tetto: number, pareggio: number,
 *   punti: {lordo: number, netto: number}[],  // netto rispetto al tetto (euro)
 *   tu: {lordo: number, netto: number}, fuori: null|'prima'|'dopo' }}
 */
export function scalinoInLordo(lordo, settings = {}, costo = null) {
  const c = costo || costoSoglia(settings);
  if (!(c.perditaMax > 0) || c.pareggio === null) return null;
  const g = Math.max(0, Number(lordo) || 0);
  const bordo = Math.max(450, 2 * c.larghezzaBuca);
  const da = c.tetto - bordo, a = c.pareggio + bordo;
  const netto = (x) => Math.round((calcNetAnnual(x, settings).net - c.nettoTetto) * 100) / 100;
  const xs = [];
  for (let i = 0; i <= 40; i++) xs.push(da + ((a - da) * i) / 40);
  xs.push(c.tetto, c.tetto + 1, c.pareggio);
  const punti = [...new Set(xs)].sort((p, q) => p - q).map((x) => ({ lordo: x, netto: netto(x) }));
  const fuori = g < da ? 'prima' : g > a ? 'dopo' : null;
  const dove = Math.min(a, Math.max(da, g));
  return { da, a, tetto: c.tetto, pareggio: c.pareggio, punti, tu: { lordo: dove, netto: netto(dove) }, fuori };
}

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
 * }}
 */
export function scalinoInOre(proiezioneAnnua, settings = {}, costo = null) {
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
  };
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

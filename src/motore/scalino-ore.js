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
    punti,
  };
}

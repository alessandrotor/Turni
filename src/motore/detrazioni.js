// Detrazione da lavoro, cuneo e trattamento integrativo: le parti che in un
// rapporto parziale non si rapportano tutte allo stesso modo. Estratte da
// net.js per il tetto di dimensioni; net.js le riesporta.

import { FISCO_ULTIMO } from './fisco/index.js';

// La detrazione da lavoro (art. 13 TUIR) in parti, perché in un rapporto
// parziale non si rapportano tutte allo stesso modo: la quota di fascia si
// rapporta ai giorni, il minimo (690 €, 1.380 a tempo determinato, solo fino
// a 15.000 €) e la maggiorazione di 65 € no. → check-rapporti-parziali.mjs
export function detrazioneLavoroParti(reddito, T = FISCO_ULTIMO) {
  let rapportabile = 0;
  if (reddito <= 15000) {
    rapportabile = T.DETR_LAV_FISSA;
  } else if (reddito <= 28000) {
    rapportabile = T.DETR_LAV_BASE_2 + T.DETR_LAV_EXTRA_2 * ((28000 - reddito) / T.DETR_LAV_RANGE_2);
  } else if (reddito <= 50000) {
    rapportabile = T.DETR_LAV_BASE_3 * ((50000 - reddito) / T.DETR_LAV_RANGE_3);
  }
  return {
    rapportabile: Math.max(0, rapportabile),
    minima: reddito <= 15000 ? (T.DETR_LAV_MINIMA ?? 690) : 0,
    minimaDeterminato: reddito <= 15000 ? (T.DETR_LAV_MINIMA_DETERMINATO ?? 1380) : 0,
    maggiorazione65: reddito >= T.DETR_LAV_BONUS_65_MIN && reddito <= T.DETR_LAV_BONUS_65_MAX
      ? T.DETR_LAV_BONUS_65 : 0,
  };
}

// La detrazione dell'anno intero, come la decide il datore sul reddito presunto.
export function detrazioneLavoro(reddito, T = FISCO_ULTIMO) {
  const p = detrazioneLavoroParti(reddito, T);
  return Math.max(p.rapportabile, p.minima) + p.maggiorazione65;
}

// Ulteriore detrazione "cuneo" per redditi 20.000–40.000
export function detrazioneCuneo(reddito, T = FISCO_ULTIMO) {
  if (reddito <= T.CUNEO_DETR_SOGLIA_MIN) return 0;
  if (reddito <= T.CUNEO_DETR_SOGLIA_PIENO) return T.CUNEO_DETR_IMPORTO;
  if (reddito <= T.CUNEO_DETR_SOGLIA_MAX) {
    return T.CUNEO_DETR_IMPORTO
      * ((T.CUNEO_DETR_SOGLIA_MAX - reddito) / (T.CUNEO_DETR_SOGLIA_MAX - T.CUNEO_DETR_SOGLIA_PIENO));
  }
  return 0;
}

// Percentuale della somma "cuneo" (L. 207/2024) spettante a un dato reddito.
// 0 sopra i 20.000 €.
export function cuneoPercent(redditoComplessivo, redditoLavoro = redditoComplessivo, T = FISCO_ULTIMO) {
  if (redditoComplessivo > T.CUNEO_SOGLIA_SOMMA) return 0;
  if (redditoLavoro <= T.CUNEO_PCT_1_SOGLIA) return T.CUNEO_PCT_1;
  if (redditoLavoro <= T.CUNEO_PCT_2_SOGLIA) return T.CUNEO_PCT_2;
  return T.CUNEO_PCT_3;
}

// Somma "cuneo" non tassata per redditi <= 20.000 (% sul reddito da lavoro).
// `redditoFascia`: il reddito rapportato all'intero anno, che sceglie SOLO la
// percentuale (L. 207/2024 art. 1 c. 5); la percentuale si applica al reddito
// vero. Senza, è il reddito stesso (anno intero).
export function bonusCuneo(redditoComplessivo, redditoLavoro, T = FISCO_ULTIMO, redditoFascia = redditoLavoro) {
  return redditoLavoro * cuneoPercent(redditoComplessivo, redditoFascia, T);
}

// Trattamento integrativo: la capienza si confronta con la detrazione da lavoro
// meno 75 € RAPPORTATI al periodo di lavoro (`quota` = giorni/365, DL 3/2020
// come modificato dalla L. 207/2024); l'indennità L. 207/2024 resta fuori dal
// metro. → docs/note-motore-net.md, check-rapporti-parziali.mjs
export function trattamentoIntegrativo(reddito, irpef, detLavoro, T = FISCO_ULTIMO, quota = 1) {
  if (reddito > T.TI_SOGLIA_MAX) return 0;
  if (reddito <= T.TI_SOGLIA_PIENO) {
    return irpef > detLavoro - T.TI_CAPIENZA_SCONTO * quota ? T.TI_MASSIMO : 0;
  }
  const diff = detLavoro - irpef;
  return Math.min(T.TI_MASSIMO, Math.max(0, diff));
}

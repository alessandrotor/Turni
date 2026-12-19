// GLI SCATTI DEGLI ORARI: in molti posti di lavoro le timbrature si arrotondano a un passo
// fisso, di solito il quarto d'ora. Un turno 10:00–11:50 lì non può esistere: è una pausa
// segnata a occhio (dicembre 2026, chi mantiene il progetto: «tutto si arrotonda ai 15 min»).
//
//   node scripts/check-scatti.mjs
//
// Lo scatto si sceglie in Impostazioni › Orario (`scattoOrari`: 1, 5, 15 o 30 minuti). Chi non
// sceglie non viene interrogato: lo si DEDUCE dallo storico, ma mai più largo del quarto d'ora.
// Uno storico tutto su :00 e :30 non dice che un 12:15 è impossibile, dice solo che non è
// ancora capitato. Pochi turni non dicono niente: senza storico gli orari restano liberi.
//
// Non è un dato del motore: il motore conta i minuti che riceve. Gli scatti decidono solo cosa
// si può scrivere (modulo del turno, «Incolla turni») e quali turni già segnati ne sono fuori.

export const SCATTI = [1, 5, 15, 30];
const MIN_ORARI = 16;          // otto turni, inizio e fine
const TOLLERANZA = 0.05;       // un orario fuori scatto su venti è un errore, non un'abitudine

const minuti = (hhmm) => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm || ''));
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};
const hhmm = (t) => `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
const orariDi = (turni) => (turni || []).flatMap((t) => [minuti(t.startTime), minuti(t.endTime)]).filter((m) => m !== null);

/** Lo scatto che lo storico rende certo: 15, 5 o 1 (libero). */
export function scattoDedotto(turni) {
  const orari = orariDi(turni);
  if (orari.length < MIN_ORARI) return 1;
  for (const s of [15, 5]) {
    if (orari.filter((m) => m % s !== 0).length / orari.length <= TOLLERANZA) return s;
  }
  return 1;
}

/** Lo scatto in uso: quello scelto in Impostazioni, altrimenti quello dello storico. */
export function scattoOrari(settings, turni) {
  const scelto = Number(settings?.scattoOrari);
  return SCATTI.includes(scelto) ? scelto : scattoDedotto(turni);
}

/** L'orario allo scatto più vicino (11:50 → 11:45 al quarto d'ora). Un orario non valido resta com'è. */
export function arrotondaOrario(orario, scatto) {
  const m = minuti(orario);
  if (m === null || !(scatto > 1)) return orario;
  return hhmm((Math.round(m / scatto) * scatto) % 1440);
}

/** I turni con un inizio o una fine fuori scatto. */
export function turniFuoriScatto(turni, scatto) {
  if (!(scatto > 1)) return [];
  return (turni || []).filter((t) => [t.startTime, t.endTime].some((o) => minuti(o) !== null && minuti(o) % scatto !== 0));
}

/** Gli stessi turni con gli orari allo scatto: per sistemarli tutti con un tocco. */
export function turniAlloScatto(turni, scatto) {
  return turniFuoriScatto(turni, scatto).map((t) => ({
    ...t, startTime: arrotondaOrario(t.startTime, scatto), endTime: arrotondaOrario(t.endTime, scatto),
  }));
}

// I minuti scritti dopo una virgola o un punto, letti con lo scatto. Sul tabellone «16,50» vuol
// dire 16 e mezza: con gli scatti a 15 minuti «,50» non può essere un minuto, quindi è una
// frazione d'ora (e «,75» non è un minuto per niente). Coi due punti («16:50») si scrivono i minuti, e restano minuti.
export function minutoScritto(m, separatore, scatto) {
  if (!(scatto > 1) || (m % scatto === 0 && m < 60) || !/[.,]/.test(separatore || '')) return m;
  const frazione = Math.round(m * 0.6);
  return m * 0.6 === frazione && frazione % scatto === 0 ? frazione : m;
}

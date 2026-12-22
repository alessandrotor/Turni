// Quando cambiano le ore settimanali in Impostazioni: da quando valgono?
//
//   node scripts/check-ore-nel-tempo.mjs
//
// Il motore sa tenere le ore di prima (`previousWeeklyHours`, motore/contratto-nel-tempo.js).
// Qui si decide solo se c'è qualcosa da chiedere: senza turni nei mesi scorsi non c'è un
// passato da proteggere, e il primo valore scritto non è un cambio.

/** L'ultimo giorno del mese prima di `oggi`, 'AAAA-MM-GG'. */
export function fineMeseScorso(oggi) {
  const d = new Date(oggi.getFullYear(), oggi.getMonth(), 0);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** 'AAAA-MM' → l'ultimo giorno di quel mese. */
export function fineDelMese(mese) {
  const [a, m] = String(mese).split('-').map(Number);
  return a > 0 && m > 0 ? `${mese}-${String(new Date(a, m, 0).getDate()).padStart(2, '0')}` : '';
}

/**
 * @param {{ prima: number, dopo: number, storia?: Array<{until: string, hours: number, id?: string}>,
 *   turni?: Array<{date: string}>, oggi: Date, id?: string }} p
 * @returns {{ storia: Array<{until: string, hours: number, id?: string}>, chiedere: string|null }}
 *   la storia da salvare («da questo mese», i mesi chiusi restano fermi) e, se c'è una
 *   domanda da fare, la riga appena aggiunta (il suo `until`).
 */
export function cambiaOre({ prima, dopo, storia = [], turni = [], oggi, id }) {
  const fino = fineMeseScorso(oggi);
  if (!(prima > 0) || !(dopo > 0) || prima === dopo) return { storia, chiedere: null };
  const gia = storia.find((s) => s.until === fino);
  // Secondo cambio nello stesso mese: le ore di mezzo non sono mai valse. Se si torna a
  // quelle di prima, la riga non serve più.
  if (gia) return { storia: gia.hours === dopo ? storia.filter((s) => s !== gia) : storia, chiedere: null };
  if (!turni.some((t) => t.date <= fino)) return { storia, chiedere: null };
  return {
    storia: [...storia, { id, until: fino, hours: prima }].sort((a, b) => a.until.localeCompare(b.until)),
    chiedere: fino,
  };
}

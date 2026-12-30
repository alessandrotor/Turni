// Quali turni già salvati lascia fuori un salvataggio: nello stesso giorno
// ferie, malattia e festività prendono il posto del lavoro, e il lavoro il loro.
// Il permesso è a ore e convive con tutto. → check-sostituzioni.mjs
import { TIPO, tipoTurno } from '../motore/assenze.js';

const GIORNATA_INTERA = new Set([TIPO.FERIE, TIPO.MALATTIA, TIPO.FESTIVITA]);

/** Vero se `a` e `b` non possono stare nello stesso giorno. */
export function siEscludono(a, b) {
  const ta = tipoTurno(a);
  const tb = tipoTurno(b);
  return (ta === TIPO.LAVORO && GIORNATA_INTERA.has(tb))
    || (tb === TIPO.LAVORO && GIORNATA_INTERA.has(ta));
}

/**
 * I turni di `esistenti` che `nuovi` sostituiscono. Un nuovo con `id` è la
 * modifica di quel turno: non sostituisce sé stesso.
 *
 * @param {{ id?: string, date: string }[]} esistenti
 * @param {{ id?: string, date: string }[]} nuovi
 * @returns {{ id?: string, date: string }[]}
 */
export function turniSostituiti(esistenti, nuovi) {
  const idNuovi = new Set(nuovi.map(n => n.id).filter(Boolean));
  return (esistenti || []).filter(s => !idNuovi.has(s.id)
    && nuovi.some(n => n.date === s.date && siEscludono(n, s)));
}

/**
 * Il turno già segnato che una giornata del PERIODO di assenza sostituisce, o null.
 * Il permesso è a ore: il turno di lavoro di quel giorno resta. Le altre assenze
 * già segnate le sostituisce ogni tipo, o le stesse ore si conterebbero due volte.
 *
 * @param {string} tipo il tipo di assenza del periodo
 * @param {{ turnoEsistente?: any }} riga una riga di `proponiPeriodo`
 */
export function sostituitoNelPeriodo(tipo, { turnoEsistente } = {}) {
  if (!turnoEsistente) return null;
  return tipo === TIPO.PERMESSO && tipoTurno(turnoEsistente) === TIPO.LAVORO ? null : turnoEsistente;
}

/** Cosa succede al turno di quel giorno, detto accanto alla riga prima di salvare. */
export function notaNelPeriodo(tipo, riga) {
  const t = riga?.turnoEsistente;
  if (!t) return '';
  const orario = t.startTime ? `${t.startTime}–${t.endTime}` : 'turno';
  return sostituitoNelPeriodo(tipo, riga) ? `sostituisce ${orario}` : `${orario} resta`;
}

// La griglia del mese: una cella per giorno, le pillole dei turni, ore ed euro della giornata.
// Staccata da CalendarView.jsx il 29/11/2026. I numeri arrivano già fatti: le ore da
// `calcShiftMinutes`, gli euro da `euroDelGiorno` (che usa `lordoTurno` del motore).

import { formatDate, isToday, isWeekend } from '../utils/dates';
import { calcShiftMinutes, formatCurrency } from '../motore/pay';
import { TIPO, ETICHETTA, tipoTurno } from '../motore/assenze';
import Icona, { ICONA_TIPO } from './Icona';
import SettimaneOre from './SettimaneOre';
import { intervalloCella } from '../utils/orario-cella';
import { isHoliday } from '../motore/holidays';
import { euroCella, formatMinutesShort } from '../utils/formato';

const DAY_HEADERS = ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'];

// Ore di una giornata, assenze comprese: è il totale che quel giorno vale in
// busta, non le sole ore lavorate.
const minutiDelGiorno = (turni) => turni.reduce((somma, s) => somma + calcShiftMinutes(s), 0);

// «18–23³⁰»: inizio E fine del turno, nel formato corto di utils/orario-cella.js.
function Ora({ p }) {
  return <>{p.ore}{p.minuti && <sup className="cal-ora-min">{p.minuti}</sup>}</>;
}
function IntervalloCella({ s }) {
  const { inizio, fine } = intervalloCella(s.startTime, s.endTime);
  return <><Ora p={inizio} />{fine && <>–<Ora p={fine} /></>}</>;
}

/**
 * @param {{ cells: Array<number|null>, year: number, month: number, byDate: Record<string, Array<any>>,
 *   allShifts: Array<any>, payByShift: any, focusDate: string|null, focusCellRef: any, sel: any,
 *   onAddShift: Function, onEditShift: Function, mostraEuro: boolean, euroDelGiorno: Function, settings?: any }} p
 */
export default function GrigliaMese({
  cells, year, month, byDate, allShifts, payByShift, focusDate, focusCellRef, sel,
  onAddShift, onEditShift, mostraEuro, euroDelGiorno, settings = {},
}) {
  return (
    // Le righe dei giorni hanno TUTTE la stessa altezza, quella della più alta (`1fr` con un
    // contenitore senza altezza): altrimenti una pill a capo allunga una sola settimana.
    <div
      className="cal-grid"
      style={{ gridTemplateRows: `auto repeat(${Math.ceil(cells.length / 7)}, minmax(4.5rem, 1fr) auto)` }}
    >
      {DAY_HEADERS.map(d => <div key={d} className="cal-day-header">{d}</div>)}
      <SettimaneOre anno={year} mese={month} turni={allShifts} mappa={payByShift} />

      {cells.map((dayNum, i) => {
        if (!dayNum) return <div key={`e${i}`} className="cal-cell cal-cell--empty" />;

        const date = new Date(year, month, dayNum);
        const dateStr = formatDate(date);
        const dayShifts = byDate[dateStr] || [];
        const today = isToday(date);
        const weekend = isWeekend(date);
        // Il festivo si vede dal numero in rosso, come su ogni calendario da muro: la
        // maggiorazione il motore la conta da solo, ma chi guarda deve poterlo sapere.
        const festivo = isHoliday(dateStr, settings);

        // La cella è un contenitore cliccabile, non un pulsante (annidare controlli in un
        // role="button" è invalido): i comandi veri sono i <button> qui dentro.
        return (
          <div
            key={dateStr}
            ref={dateStr === focusDate ? focusCellRef : null}
            className={[
              'cal-cell',
              today ? 'cal-cell--today' : '',
              weekend ? 'cal-cell--weekend' : '',
              dateStr === focusDate ? 'cal-cell--focus' : '',
              dayShifts.some(s => s.note) ? 'cal-cell--nota' : '', // una nota si vede a colpo d'occhio
            ].join(' ')}
            onClick={e => { if (e.target === e.currentTarget) onAddShift(dateStr); }} {...sel.props(dateStr, dayShifts.length === 0, dayShifts)}
          >
            <button
              type="button"
              className="cal-cell-add"
              onClick={() => onAddShift(dateStr)}
              aria-label={`Aggiungi turno il ${dayNum}/${month + 1}${festivo ? ', festivo' : ''}`}
            >
              <span className={`cal-day-num${today ? ' cal-day-num--today' : festivo ? ' cal-day-num--festivo' : ''}`}>
                {dayNum}
              </span>
            </button>
            <div className="cal-shifts">
              {dayShifts.map(s => {
                const t = tipoTurno(s);
                // Un'assenza non ha un orario da mostrare: al suo posto va
                // l'icona del tipo, che è l'informazione vera di quel giorno.
                const assente = t !== TIPO.LAVORO;
                const ore = calcShiftMinutes(s) / 60;
                return (
                  <button
                    key={s.id} data-turno={s.id}
                    type="button"
                    className={`cal-shift-pill${assente ? ` cal-shift-pill--${t}` : ''}`}
                    onClick={e => { e.stopPropagation(); onEditShift(s); }}
                    title={assente
                      ? `${ETICHETTA[t]} · ${ore} h${s.note ? ` | ${s.note}` : ''}`
                      : `${s.startTime}–${s.endTime}${s.note ? ` | ${s.note}` : ''}`}
                    aria-label={assente
                      ? `Modifica ${ETICHETTA[t].toLowerCase()} del ${dayNum}/${month + 1}`
                      : `Modifica turno ${s.startTime}–${s.endTime}`}
                  >
                    {assente ? <Icona nome={ICONA_TIPO[t]} piastrella /> : <IntervalloCella s={s} />}
                  </button>
                );
              })}
            </div>
            {/* Il totale della giornata: le pill dicono quando, questo
                quanto. Con più turni andrebbe sommato a mente, e la pausa
                di un turno spezzato non si conta. */}
            {dayShifts.length > 0 && (
              <span
                className="cal-day-total"
                title={dayShifts.length > 1
                  ? `${dayShifts.length} turni, ${formatMinutesShort(minutiDelGiorno(dayShifts))} in totale`
                  : `${formatMinutesShort(minutiDelGiorno(dayShifts))} in questa giornata`}
              >
                {formatMinutesShort(minutiDelGiorno(dayShifts))}
              </span>
            )}
            {/* Quanto vale la giornata, se l'utente ha chiesto di vederlo.
                Arrotondato all'euro: nella cella servono tre cifre che si
                leggano di sfuggita, non il centesimo — quello sta
                nell'agenda e nel riepilogo. Niente «0 €» quando manca la
                paga oraria: uno zero sembrerebbe un turno non pagato invece
                che un dato che non c'è. */}
            {mostraEuro && euroDelGiorno(dayShifts) !== null && (
              <span
                className="cal-day-euro"
                title={`${formatCurrency(euroDelGiorno(dayShifts))} lordi in questa giornata`}
              >
                {euroCella(euroDelGiorno(dayShifts))}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}

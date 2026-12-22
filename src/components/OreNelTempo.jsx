import { parseNum } from '../motore/pay';
import { fineDelMese } from '../utils/ore-nel-tempo';
import { genId } from '../utils/id';

// Le ore settimanali di prima di un cambio di contratto (motore/contratto-nel-tempo.js):
// la domanda dopo il salvataggio, e l'elenco che si corregge in Impostazioni › Orario.

const nomeMese = (iso) => new Date(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, 1)
  .toLocaleDateString('it-IT', { month: 'long', year: 'numeric' });
const it = (n) => String(n).replace('.', ',');

/** «Da quando?»: compare a cose salvate, con la risposta prudente già in vigore. */
export function DaQuando({ cambio, onDaSempre, onVaBene }) {
  if (!cambio) return null;
  return (
    <div className="cosa-manca" role="status">
      <strong>Le {it(cambio.dopo)} ore da quando valgono?</strong>
      <p className="form-hint">
        Fino a {nomeMese(cambio.fino)} conto ancora {it(cambio.prima)} ore, così i mesi chiusi restano fermi.
        Se invece stavi correggendo un errore, valgono da sempre.
      </p>
      <div style={{ display: 'flex', gap: '.5rem', flexWrap: 'wrap', marginTop: '.5rem' }}>
        <button type="button" className="btn btn-primary" onClick={onVaBene}>Da questo mese</button>
        <button type="button" className="btn btn-secondary" onClick={onDaSempre}>Da sempre</button>
      </div>
    </div>
  );
}

/** Le righe «fino a … erano … ore». */
export function OrePrecedenti({ righe, onCambia }) {
  const modifica = (id, patch) => onCambia(righe.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  return (
    <div className="form-group">
      {righe.length > 0 && (
        <div className="rate-changes">
          {righe.map((r) => (
            <div key={r.id} className="rate-change-row">
              <div className="rate-change-fields">
                <div className="form-group">
                  <label className="form-label form-label--sm" htmlFor={`ore-fino-${r.id}`}>Fino a tutto</label>
                  <input id={`ore-fino-${r.id}`} type="month" className="form-input" value={r.until.slice(0, 7)}
                    onChange={(e) => modifica(r.id, { until: fineDelMese(e.target.value) })} />
                </div>
                <div className="form-group">
                  <label className="form-label form-label--sm" htmlFor={`ore-di-${r.id}`}>Ore a settimana</label>
                  <input id={`ore-di-${r.id}`} type="text" inputMode="decimal" className="form-input" value={r.hours}
                    onChange={(e) => modifica(r.id, { hours: e.target.value })} />
                </div>
              </div>
              <button type="button" className="rate-change-remove" aria-label="Togli" onClick={() => onCambia(righe.filter((x) => x.id !== r.id))}>✕</button>
            </div>
          ))}
        </div>
      )}
      <button type="button" className="linklike" onClick={() => onCambia([...righe, { id: genId(), until: '', hours: '' }])}>
        Prima avevi altre ore?
      </button>
    </div>
  );
}

export const orePerModulo = (storia) => (Array.isArray(storia) ? storia : [])
  .map((s) => ({ id: s.id ?? genId(), until: s.until ?? '', hours: it(s.hours ?? '') }));

export const oreDaModulo = (righe) => righe
  .filter((r) => r.until && parseNum(r.hours) > 0)
  .map((r) => ({ id: r.id, until: r.until, hours: parseNum(r.hours) }))
  .sort((a, b) => a.until.localeCompare(b.until));

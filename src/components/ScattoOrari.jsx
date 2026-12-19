import { useState } from 'react';
import { scattoDedotto, turniFuoriScatto, turniAlloScatto } from '../utils/scatti';

// Impostazioni › Orario: a che scatti vanno gli orari (utils/scatti.js). Vuoto = dedotto dallo
// storico, e la voce lo dice. Sotto, i turni già segnati fuori scatto: non si toccano da soli,
// si sistemano con un tocco e si torna indietro con «Annulla».
export default function ScattoOrari({ valore, onChange, turni, onCorreggiTurni }) {
  const dedotto = scattoDedotto(turni);
  const scatto = Number(valore) || dedotto;
  const fuori = turniFuoriScatto(turni, scatto);
  const [prima, setPrima] = useState(null);   // i turni com'erano, per «Annulla»

  const sistema = () => {
    setPrima(fuori);
    onCorreggiTurni(turniAlloScatto(turni, scatto));
  };
  const annulla = () => { onCorreggiTurni(prima); setPrima(null); };
  const giorno = (t) => `${Number(t.date.slice(8))}/${Number(t.date.slice(5, 7))}`;

  return (
    <div className="form-group">
      <label className="form-label" htmlFor="scatto-orari">Orari a scatti di</label>
      <select id="scatto-orari" className="form-input" value={valore} onChange={onChange}>
        <option value="">{dedotto > 1 ? `${dedotto} minuti, come i tuoi turni` : 'Liberi, come i tuoi turni'}</option>
        <option value="1">Liberi, al minuto</option>
        <option value="5">5 minuti</option>
        <option value="15">15 minuti</option>
        <option value="30">30 minuti</option>
      </select>
      <p className="form-hint">Se le timbrature si arrotondano, un orario fuori scatto non può esistere.</p>
      {prima ? (
        <>
          <p className="form-hint">Sistemat{prima.length === 1 ? 'o 1 turno' : `i ${prima.length} turni`}.</p>
          <button type="button" className="btn btn-secondary" onClick={annulla}>Annulla</button>
        </>
      ) : fuori.length > 0 && onCorreggiTurni && (
        <>
          <p className="form-hint">
            {fuori.length === 1 ? '1 turno è' : `${fuori.length} turni sono`} fuori scatto:{' '}
            {fuori.slice(0, 2).map((t) => `${giorno(t)} ${t.startTime}–${t.endTime}`).join(', ')}{fuori.length > 2 ? '…' : ''}.
          </p>
          <button type="button" className="btn btn-secondary" onClick={sistema}>Portali a {scatto} minuti</button>
        </>
      )}
    </div>
  );
}

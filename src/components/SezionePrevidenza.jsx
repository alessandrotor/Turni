// Impostazioni: fondo pensione e cassa sanitaria trattenuti in busta.
//
// Sta in un file a sé perché Settings.jsx è congelato alla sua misura
// (check-dimensioni). Il conto lo fa il motore (motore/previdenza.js): qui si
// leggono e si salvano due numeri, e si dice cosa cambiano.

import { parseNum } from '../motore/pay';
import { TETTO_FONDO_PENSIONE } from '../motore/previdenza';
import Icona from './Icona';
import { ENABLE_FONDO_PENSIONE } from '../config/features';

const comeTesto = (n) => (Number(n) ? String(Number(n)).replace('.', ',') : '');

export const formPrevidenza = (settings) => ({
  fondoPensionePct: comeTesto(settings.fondoPensionePct),
  cassaSanitariaEuro: comeTesto(settings.cassaSanitariaEuro),
  bonusPremioRisultato: !!settings.bonusPremioRisultato,
});

export const salvaPrevidenza = (form) => ({
  fondoPensionePct: parseNum(form.fondoPensionePct),
  cassaSanitariaEuro: parseNum(form.cassaSanitariaEuro),
  bonusPremioRisultato: !!form.bonusPremioRisultato,
});

// Il bonus come premio di risultato (motore/premio-risultato.js): sta qui per
// la stessa ragione della sezione sotto, Settings.jsx non può crescere.
export function PremioRisultato({ form, setCheck }) {
  return (
    <label className="check-row" htmlFor="premio-risultato">
      <input id="premio-risultato" type="checkbox" checked={!!form.bonusPremioRisultato} onChange={setCheck('bonusPremioRisultato')} />
      <span>
        È un <strong>premio di risultato</strong> (tassato all&apos;1% invece che con l&apos;IRPEF). Solo se la
        busta lo scrive così; non ancora riscontrato su una busta.
      </span>
    </label>
  );
}

export default function SezionePrevidenza({ form, set }) {
  // Il fondo pensione è una funzione futura (flag spento). Il campo resta solo
  // per chi l'aveva già compilato: il motore lo conta, e una cifra che cambia le
  // tasse non può stare dove non si vede né si cancella.
  const fondo = ENABLE_FONDO_PENSIONE || !!Number(String(form.fondoPensionePct).replace(',', '.'));
  return (
    <details className="settings-section">
      <summary className="settings-section-title"><Icona nome="banca" /> {fondo ? 'Fondo pensione e cassa sanitaria' : 'Cassa sanitaria'}</summary>
      <p className="settings-section-desc">
        Solo se {fondo ? 'te li' : 'te la'} <strong>trattengono in busta</strong>. {fondo ? 'Escono' : 'Esce'} dal reddito come i contributi
        INPS: paghi meno IRPEF e la tua soglia lorda dei 15.000 € sale. Non {fondo ? 'metterli' : 'metterla'} fra le
        trattenute fisse, che non toccano le tasse.
      </p>
      <div className="form-row">
        {fondo && <div className="form-group">
          <label className="form-label" htmlFor="fondo-pensione">Fondo pensione, quota tua</label>
          <div className="input-with-symbol">
            <span className="input-symbol">%</span>
            <input
              id="fondo-pensione"
              type="text"
              inputMode="decimal"
              className="form-input form-input--with-symbol"
              placeholder="0"
              value={form.fondoPensionePct}
              onChange={set('fondoPensionePct')}
            />
          </div>
        </div>}
        <div className="form-group">
          <label className="form-label" htmlFor="cassa-sanitaria">Cassa sanitaria, quota tua</label>
          <div className="input-with-symbol">
            <span className="input-symbol">€</span>
            <input
              id="cassa-sanitaria"
              type="text"
              inputMode="decimal"
              className="form-input form-input--with-symbol"
              placeholder="0"
              value={form.cassaSanitariaEuro}
              onChange={set('cassaSanitariaEuro')}
            />
          </div>
        </div>
      </div>
      <p className="form-hint">
        {fondo && <>Fondo pensione: la percentuale a tuo carico (la trovi nel modulo di adesione o in busta),
        fino a {TETTO_FONDO_PENSIONE.toLocaleString('it-IT')} € l'anno. Il TFR versato al fondo
        non conta. </>}Cassa sanitaria (es. Fondo Est): la quota al mese.
      </p>
      <p className="form-hint">
        <Icona nome="avviso" /> Dalla norma (art. 51 TUIR), <strong>non ancora riscontrato su una busta</strong>.
      </p>
    </details>
  );
}

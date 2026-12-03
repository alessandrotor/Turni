import { parseNum } from '../motore/pay';
import { genId } from '../utils/id';
import { PremioRisultato } from './SezionePrevidenza';
import Icona from './Icona';

// Le tre sezioni di Impostazioni fatte di righe da aggiungere e togliere: paghe precedenti,
// voci fisse e trattenute fisse. `aggiorna` è il setForm di Settings che segna anche il
// modulo come non salvato.
const VOCE_VUOTA = { label: '', amount: '' };

function usaElenco(aggiorna) {
  return {
    aggiungi: (chiave, vuota) => aggiorna(f => ({ ...f, [chiave]: [...f[chiave], { id: genId(), ...vuota }] })),
    cambia: (chiave, id, campo) => (e) => {
      const value = e.target.value;
      aggiorna(f => ({ ...f, [chiave]: f[chiave].map(v => (v.id === id ? { ...v, [campo]: value } : v)) }));
    },
    togli: (chiave, id) => aggiorna(f => ({ ...f, [chiave]: f[chiave].filter(v => v.id !== id) })),
  };
}

export function PagheFisse({ form, aggiorna }) {
  const { aggiungi, cambia, togli } = usaElenco(aggiorna);
  return (
    <details className="settings-section">
      <summary className="settings-section-title"><Icona nome="aggiorna" /> Paghe precedenti (aumenti)</summary>
      <p className="settings-section-desc">
        Hai avuto un aumento durante l'anno? Elenca qui le paghe che avevi <strong>prima</strong>,
        indicando fino a quale giorno erano in vigore. I turni <strong>fino a</strong> quella data
        useranno la paga indicata; tutti gli altri usano la paga attuale qui sopra.
      </p>

      {form.previousRates.length > 0 && (
        <div className="rate-changes">
          {form.previousRates.map(c => (
            <div key={c.id} className="rate-change-row">
              <div className="rate-change-fields">
                <div className="form-group">
                  <label className="form-label form-label--sm">Fino al giorno</label>
                  <input
                    type="date"
                    className="form-input"
                    value={c.until}
                    onChange={cambia('previousRates', c.id, 'until')}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label form-label--sm">Paga di allora (€/ora)</label>
                  <div className="input-with-symbol">
                    <span className="input-symbol">€</span>
                    <input
                      type="text"
                      inputMode="decimal"
                      className="form-input form-input--with-symbol"
                      placeholder="0,00"
                      value={c.rate}
                      onChange={cambia('previousRates', c.id, 'rate')}
                    />
                  </div>
                </div>
              </div>
              <button
                type="button"
                className="rate-change-remove"
                onClick={() => togli('previousRates', c.id)}
                aria-label="Rimuovi paga precedente"
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      )}

      <button type="button" className="btn btn-secondary btn--full" onClick={() => aggiungi('previousRates', { until: '', rate: '' })}>
        + Aggiungi paga precedente
      </button>
    </details>
  );
}

export function VociFisse({ form, aggiorna, set, setCheck }) {
  const { aggiungi, cambia, togli } = usaElenco(aggiorna);
  return (
    <details className="settings-section">
      <summary className="settings-section-title"><Icona nome="piu" /> Voci fisse mensili</summary>
      <p className="settings-section-desc">
        Importi che ricevi <strong>ogni mese</strong> oltre ai turni (indennità di
        flessibilità, superminimo, elemento fisso…). Vengono <strong>sommati al lordo del
        mese</strong> nella stima del netto.
      </p>

      {form.fixedMonthlyItems.length > 0 && (
        <div className="rate-changes">
          {form.fixedMonthlyItems.map(v => (
            <div key={v.id} className="rate-change-row">
              <div className="rate-change-fields">
                <div className="form-group">
                  <label className="form-label form-label--sm">Descrizione</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="es. Indennità flessibilità"
                    value={v.label}
                    onChange={cambia('fixedMonthlyItems', v.id, 'label')}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label form-label--sm">Importo mensile (€)</label>
                  <div className="input-with-symbol">
                    <span className="input-symbol">€</span>
                    <input
                      type="text"
                      inputMode="decimal"
                      className="form-input form-input--with-symbol"
                      placeholder="0,00"
                      value={v.amount}
                      onChange={cambia('fixedMonthlyItems', v.id, 'amount')}
                    />
                  </div>
                </div>
              </div>
              <button
                type="button"
                className="rate-change-remove"
                onClick={() => togli('fixedMonthlyItems', v.id)}
                aria-label="Rimuovi voce fissa"
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      )}

      <button type="button" className="btn btn-secondary btn--full" onClick={() => aggiungi('fixedMonthlyItems', VOCE_VUOTA)}>
        + Aggiungi voce fissa
      </button>

      <div className="net-group-label">Bonus mensile (occasionale)</div>
      <div className="form-group">
        <label className="form-label" htmlFor="monthly-bonus-amount">
          Importo del bonus, quando lo prendi
        </label>
        <div className="input-with-symbol">
          <span className="input-symbol">€</span>
          <input
            id="monthly-bonus-amount"
            type="text"
            inputMode="decimal"
            className="form-input form-input--with-symbol"
            placeholder="0,00"
            value={form.monthlyBonusAmount}
            onChange={set('monthlyBonusAmount')}
          />
        </div>
        <p className="form-hint">
          Per un bonus fisso che non prendi per forza ogni mese (es. bonus presenza, premio a
          scaglioni): l'importo è sempre lo stesso, imposta qui una volta sola. Dal calendario
          poi spunti i mesi in cui l'hai preso.
        </p>
        {Number(parseNum(form.monthlyBonusAmount)) > 0 && <PremioRisultato form={form} setCheck={setCheck} />}
      </div>
    </details>
  );
}

export function TrattenuteFisse({ form, aggiorna }) {
  const { aggiungi, cambia, togli } = usaElenco(aggiorna);
  return (
    <details className="settings-section">
      <summary className="settings-section-title"><Icona nome="meno" /> Trattenute fisse mensili</summary>
      <p className="settings-section-desc">
        Importi che ti vengono trattenuti <strong>ogni mese</strong> oltre alle tasse (quota
        associativa, rata di un prestito, altro). Vengono <strong>sottratti dal netto</strong>
        senza toccare imponibile o tasse, come in busta.
      </p>

      {form.fixedMonthlyDeductions.length > 0 && (
        <div className="rate-changes">
          {form.fixedMonthlyDeductions.map(v => (
            <div key={v.id} className="rate-change-row">
              <div className="rate-change-fields">
                <div className="form-group">
                  <label className="form-label form-label--sm">Descrizione</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="es. Quota associativa, rata prestito…"
                    value={v.label}
                    onChange={cambia('fixedMonthlyDeductions', v.id, 'label')}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label form-label--sm">Importo mensile (€)</label>
                  <div className="input-with-symbol">
                    <span className="input-symbol">€</span>
                    <input
                      type="text"
                      inputMode="decimal"
                      className="form-input form-input--with-symbol"
                      placeholder="0,00"
                      value={v.amount}
                      onChange={cambia('fixedMonthlyDeductions', v.id, 'amount')}
                    />
                  </div>
                </div>
              </div>
              <button
                type="button"
                className="rate-change-remove"
                onClick={() => togli('fixedMonthlyDeductions', v.id)}
                aria-label="Rimuovi trattenuta fissa"
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      )}

      <button type="button" className="btn btn-secondary btn--full" onClick={() => aggiungi('fixedMonthlyDeductions', VOCE_VUOTA)}>
        + Aggiungi trattenuta fissa
      </button>
    </details>
  );
}

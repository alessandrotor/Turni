import { ENABLE_NET_CALC } from '../config/features';
import Icona from './Icona';
import ValoreSezione from './ValoreSezione';
import { riassuntoReddito } from '../utils/riassunto-impostazioni';

import { modoTrattamentoIntegrativo } from '../motore/net';
import { parseNum } from '../motore/pay';

// Sezioni di Impostazioni su assenze, reddito, TFR e addizionali. I campi sono del <form>
// di Settings.jsx: qui si disegnano, lo stato e il salvataggio restano là.

// Ferie, permessi e malattia
export function SezioneAssenze({ form, set, weeklyHours, oreAssenzaCalcolate, settings, permessi = null }) {
  return (
    <details className="settings-section">
      <summary className="settings-section-title"><Icona nome="ferie" /> Ferie, permessi e malattia</summary>
      {/* I permessi (ROL) da una busta: nel riepilogo compaiono solo vicino a una scadenza, qui sempre. */}
      {permessi}
      <p className="settings-section-desc">
        In busta una giornata di ferie, permesso, malattia o festività vale un
        <strong> numero fisso di ore</strong>, non l'orario che avresti fatto. Senza
        segnarle, le ore dell'app restano sotto quelle del cedolino.
      </p>

      <div className="form-row">
        <div className="form-group">
          <label className="form-label" htmlFor="working-days">Giorni lavorativi a settimana</label>
          <input
            id="working-days"
            type="number"
            className="form-input"
            min="1"
            max="7"
            step="any"
            value={form.workingDaysPerWeek}
            onChange={set('workingDaysPerWeek')}
          />
        </div>
        <div className="form-group">
          <label className="form-label" htmlFor="absence-hours-setting">Ore di una giornata non lavorata</label>
          <input
            id="absence-hours-setting"
            type="number"
            className="form-input"
            min="0"
            max="24"
            step="any"
            placeholder={String(oreAssenzaCalcolate)}
            value={form.absenceDailyHours}
            onChange={set('absenceDailyHours')}
          />
        </div>
      </div>
      <p className="form-hint">
        Vuoto = calcolato dal contratto: {weeklyHours || 0} h ÷ {form.workingDaysPerWeek || 6} giorni
        = <strong>{oreAssenzaCalcolate} h</strong> al giorno.
      </p>

      <p className="settings-section-desc" style={{ marginTop: '1rem' }}>
        <strong>Malattia.</strong> Molti contratti pagano i primi giorni di ogni malattia
        in modo diverso dai successivi. La carenza si conta per <strong>evento</strong>:
        due malattie separate hanno ciascuna i propri giorni iniziali.
      </p>
      <div className="form-row">
        <div className="form-group">
          <label className="form-label" htmlFor="carenza-giorni">Primi giorni</label>
          <input
            id="carenza-giorni"
            type="number"
            className="form-input"
            min="0"
            max="30"
            step="any"
            value={form.malattiaCarenzaGiorni}
            onChange={set('malattiaCarenzaGiorni')}
          />
        </div>
        <div className="form-group">
          <label className="form-label" htmlFor="carenza-pct">% in quei giorni</label>
          <div className="input-with-symbol">
            <span className="input-symbol">%</span>
            <input
              id="carenza-pct"
              type="number"
              className="form-input form-input--with-symbol"
              min="0"
              max="100"
              step="any"
              value={form.malattiaCarenzaPct}
              onChange={set('malattiaCarenzaPct')}
            />
          </div>
        </div>
        <div className="form-group">
          <label className="form-label" htmlFor="malattia-pct">% dopo</label>
          <div className="input-with-symbol">
            <span className="input-symbol">%</span>
            <input
              id="malattia-pct"
              type="number"
              className="form-input form-input--with-symbol"
              min="0"
              max="100"
              step="any"
              value={form.malattiaPct}
              onChange={set('malattiaPct')}
            />
          </div>
        </div>
      </div>
      <p className="form-hint form-hint--warn">
        <Icona nome="avviso" /> Questi valori <strong>non sono verificati</strong>, a differenza di contributi e
        aliquote fiscali. La struttura è quella dello schema INPS (primi giorni a parte), ma
        quanto prendi davvero dipende dal contratto <em>e dall'azienda</em>.
      </p>
      <p className="form-hint">
        I primi giorni sono proposti a <strong>0%</strong> perché molti contratti non li
        pagano — ma <strong>certe aziende li pagano lo stesso</strong>, per scelta propria:
        in due cedolini esaminati compare una voce «Carenza malattia» con un importo. Se hai
        una busta con un periodo di malattia, guardala prima di lasciare zero: la differenza
        su una settimana di malattia non è piccola.
      </p>
    </details>
  );
}

// Reddito e bonus Renzi
export function SezioneReddito({ form, set, settings }) {
  return (
    <details className="settings-section">
      <summary className="settings-section-title"><Icona nome="euro" /> Guadagnato finora <ValoreSezione testo={riassuntoReddito(form)} /></summary>
      <p className="settings-section-desc">
        Nel calendario vedi il tuo <strong>reddito totale</strong> dell'anno e quanto puoi
        ancora guadagnare prima di superare le soglie del trattamento integrativo (ex bonus
        Renzi). Inserisci il <strong>lordo totale già guadagnato quest'anno</strong> e
        <strong> fino a quale mese</strong> è compreso: dai mesi successivi l'app
        <strong> aggiunge automaticamente</strong> i turni che inserisci, senza contare due volte
        quelli già compresi. Può includere anche redditi da altri lavori. Se inserisci tutti i
        turni dell'anno da zero, lascia 0.
      </p>

      <div className="form-group">
        <label className="form-label" htmlFor="prior-income">Reddito lordo già guadagnato quest'anno</label>
        <div className="input-with-symbol">
          <span className="input-symbol">€</span>
          <input
            id="prior-income"
            type="text"
            inputMode="decimal"
            className="form-input form-input--with-symbol"
            placeholder="0,00"
            value={form.priorTaxableIncome}
            onChange={set('priorTaxableIncome')}
          />
        </div>
      </div>

      {parseNum(form.priorTaxableIncome) > 0 && (
        <div className="form-group">
          <label className="form-label" htmlFor="prior-month">Comprende i turni fino a tutto il mese di</label>
          <input
            id="prior-month"
            type="month"
            className="form-input"
            value={form.priorIncomeMonth}
            onChange={set('priorIncomeMonth')}
          />
          <p className="form-hint">
            I turni di questo mese e dei precedenti sono considerati già inclusi nell'importo
            qui sopra; quelli dei mesi successivi vengono sommati.
          </p>
        </div>
      )}
    </details>
  );
}

// TFR in busta
export function SezioneTfr({ form, set, setCheck, settings }) {
  return (
    <details className="settings-section">
      <summary className="settings-section-title"><Icona nome="valigetta" /> TFR in busta (anticipo)</summary>
      <p className="settings-section-desc">
        Se hai scelto di ricevere il TFR mensilmente in busta invece di accantonarlo,
        attiva questa opzione. Viene aggiunta al netto una quota di circa il
        <strong> 6,91%</strong> del lordo (1/13,5 meno lo 0,50% del Fondo di garanzia).
        Il TFR ha tassazione separata: è una stima indicativa.
      </p>

      <label className="check-row">
        <input
          type="checkbox"
          checked={form.tfrInBusta}
          onChange={setCheck('tfrInBusta')}
        />
        <span>Aggiungi la quota TFR in busta (anticipo sul netto)</span>
      </label>

      {form.tfrInBusta && (
        <div className="form-group">
          <label className="form-label" htmlFor="tfr-tax">Aliquota TFR — tassazione separata (%)</label>
          <div className="input-with-symbol">
            <span className="input-symbol">%</span>
            <input
              id="tfr-tax"
              type="text"
              inputMode="decimal"
              className="form-input form-input--with-symbol"
              placeholder="23"
              value={form.tfrTaxRate}
              onChange={set('tfrTaxRate')}
            />
          </div>
          <p className="form-hint">
            Il TFR è tassato a parte con l'aliquota media dei tuoi redditi (niente addizionali).
            Se la conosci dalla busta mettila qui; vuoto = stima al 23%.
          </p>
        </div>
      )}
    </details>
  );
}

// Addizionali IRPEF — stima netto (gated dal feature flag)
export function SezioneAddizionali({ form, set, setCheck, settings }) {
  if (!ENABLE_NET_CALC) return null;
  return (
    <details className="settings-section">
      <summary className="settings-section-title"><Icona nome="ricevuta" /> Addizionali IRPEF</summary>
      <p className="settings-section-desc">
        Usate per la stima del netto. Variano in base alla tua residenza:
        l'addizionale regionale va da ~1,23% a ~3,33%, la comunale da 0% a ~0,9%.
        Imposta le aliquote del tuo Comune/Regione per una stima più precisa.
      </p>

      <div className="form-row">
        <div className="form-group">
          <label className="form-label" htmlFor="add-reg">Addizionale regionale (%)</label>
          <div className="input-with-symbol">
            <span className="input-symbol">%</span>
            <input
              id="add-reg"
              type="text"
              inputMode="decimal"
              className="form-input form-input--with-symbol"
              placeholder="1,23"
              value={form.addRegionalePct}
              onChange={set('addRegionalePct')}
            />
          </div>
        </div>
        <div className="form-group">
          <label className="form-label" htmlFor="add-com">Addizionale comunale (%)</label>
          <div className="input-with-symbol">
            <span className="input-symbol">%</span>
            <input
              id="add-com"
              type="text"
              inputMode="decimal"
              className="form-input form-input--with-symbol"
              placeholder="0,00"
              value={form.addComunalePct}
              onChange={set('addComunalePct')}
            />
          </div>
        </div>
      </div>

      <label className="check-row">
        <input
          type="checkbox"
          checked={form.addizionaliAltrove}
          onChange={setCheck('addizionaliAltrove')}
        />
        <span>Addizionali già trattenute da un altro datore (non applicarle → 0)</span>
      </label>

      <label className="check-row">
        <input
          type="checkbox"
          checked={form.noAddizionali}
          onChange={setCheck('noAddizionali')}
        />
        <span>Primo anno di lavoro: addizionali non ancora attive (nessun anno precedente da cui calcolarle)</span>
      </label>

      <div className="form-group">
        <label className="form-label" htmlFor="ti-mode">Trattamento integrativo — proiezione automatica</label>
        <select
          id="ti-mode"
          className="form-input"
          value={form.tiProjectionMode}
          onChange={set('tiProjectionMode')}
        >
          <option value="stimato">Reddito annuo stimato (contratto/RAL + voci fisse + bonus)</option>
          <option value="ytd">Dinamica dal maturato (annualizza il guadagnato finora)</option>
        </select>
        <p className="form-hint">
          Il TI viene incluso o escluso da solo in base a questa proiezione (soglie 15.000/28.000€
          e capienza), come fa un software paghe. Il dettaglio del netto mostra la decisione.
        </p>
      </div>

      {/* Tre stati invece di una casella, perché il default è cambiato.
          Prima l'app includeva sempre il bonus e serviva un modo per
          toglierlo; ora decide mese per mese come fa il datore, e chi
          vuole vederlo comunque ha bisogno dell'opposto. Chi aveva
          spuntato la vecchia casella ritrova «Mai» (vedi
          modoTrattamentoIntegrativo in net.js). */}
      <label className="form-label" htmlFor="ti-modo">Bonus di 100 € al mese (trattamento integrativo)</label>
      <select
        id="ti-modo"
        className="form-input"
        value={form.tiModo}
        onChange={set('tiModo')}
      >
        <option value="auto">Come fa il mio datore (consigliato)</option>
        <option value="sempre">Contalo sempre</option>
        <option value="mai">Non contarlo mai</option>
      </select>
      <p className="form-hint">
        <strong>Come fa il mio datore</strong>: ogni mese stima il reddito dell'anno — quanto
        hai preso finora più questo mese fino a dicembre — e il tratt. integrativo compare
        solo se la stima sta sotto i <strong>15.000 €</strong>. È quello che succede davvero
        in busta, verificato su sei cedolini.
        <br /><br />
        <strong>Contalo sempre</strong>: se il tuo datore te lo accredita comunque. Alla
        fine dell'anno il conto torna uguale: quello che non hai preso mese per mese
        arriva col conguaglio di dicembre.
        <br /><br />
        <strong>Non contarlo mai</strong>: vedi ~100 € in meno al mese, ma a dicembre
        nessuna trattenuta. Conviene a chi ha <strong>più datori nello stesso anno</strong>,
        contratti a termine o un reddito che cambia molto: sono i casi in cui il datore lo
        accredita credendo di essere l'unico, e poi si torna indietro. Questa scelta dice
        all'app di non contarlo, non cambia la busta paga: <strong>controlla in busta</strong> se
        la voce c'è ancora.
      </p>
    </details>
  );
}

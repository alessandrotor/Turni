import Icona from './Icona';
import ValoreSezione from './ValoreSezione';
import { riassuntoOrario, riassuntoMaggiorazioni } from '../utils/riassunto-impostazioni';

import { parseNum } from '../motore/pay';

// Sezioni di Impostazioni sul lavoro: orario e maggiorazioni. I campi sono del <form> di
// Settings.jsx: qui si disegnano, lo stato e il salvataggio restano là.

// Ore previste / lavoro a chiamata
export function OrarioLavoro({ form, set, setCheck, ccnlPreset, weeklyHours, mensilizzato, oreMensili, fullTimeWeeklyHours, settings }) {
  return (
    <details className="settings-section">
      <summary className="settings-section-title"><Icona nome="appunti" /> Orario di lavoro <ValoreSezione testo={riassuntoOrario(form)} /></summary>

      <label className="check-row">
        <input
          type="checkbox"
          checked={form.onCall}
          onChange={setCheck('onCall')}
        />
        <span>Lavoratore a chiamata (senza ore settimanali fisse)</span>
      </label>

      {!form.onCall ? (
        <>
          <p className="settings-section-desc">
            Quante ore dovresti lavorare ogni settimana secondo il tuo contratto.
            Le ore oltre questa soglia diventano <strong>supplementari</strong>; oltre
            le ore full-time (sotto) diventano <strong>straordinari</strong>, con una
            maggiorazione diversa.
          </p>
          {mensilizzato && (
            <p className="settings-section-desc">
              Il CCNL {ccnlPreset.label} è <strong>mensilizzato</strong>: in busta la
              retribuzione è un numero fisso di ore al mese ({oreMensili} h), e sono
              supplementari le ore che superano quel totale nel mese — non quelle oltre
              le {weeklyHours || 0} h della singola settimana. Il mese, per la busta, va
              da lunedì a domenica: la settimana a cavallo conta tutta nel mese in cui
              comincia.
            </p>
          )}
          <div className="form-group">
            <label className="form-label" htmlFor="expected-hours">Ore settimanali</label>
            <input
              id="expected-hours"
              type="number"
              className="form-input"
              // `required` e `min="1"`: lo zero è un dato mancante travestito (ogni ora
              // diventerebbe supplementare).
              required
              min="1"
              max="84"
              step="any"
              // `?? ''` e non `|| ''`: con `||` uno zero salvato si ripresentava come campo
              // VUOTO, identico a «non l'ho ancora messo».
              value={form.expectedWeeklyHours ?? ''}
              onChange={set('expectedWeeklyHours')}
            />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="fulltime-hours">Ore settimanali full-time</label>
            <input
              id="fulltime-hours"
              type="number"
              className="form-input"
              min="0"
              max="84"
              step="any"
              value={form.fullTimeWeeklyHours || ''}
              onChange={set('fullTimeWeeklyHours')}
            />
            <p className="form-hint">
              Se lavori part-time: le ore oltre questa soglia sono straordinari, non
              supplementari. Uguale alle "ore settimanali" se sei già full-time.
            </p>
          </div>
        </>
      ) : (
        <>
          <p className="settings-section-desc">
            Senza ore fisse, lo straordinario e il reddito annuo vanno impostati a mano.
            Lo straordinario scatta per le ore che superano la soglia <strong>giornaliera</strong>.
            Il reddito annuo serve solo a stimare l'aliquota fiscale; se lo lasci vuoto viene
            stimato annualizzando i turni che hai inserito.
          </p>
          {/* Chi sceglie un CCNL mensilizzato E «a chiamata» non vede il mese
              di paga a settimane intere, e senza una riga che lo dica sembra
              che l'app se ne sia dimenticata. */}
          {ccnlPreset.mensilizzato && (
            <p className="settings-section-desc">
              Il CCNL {ccnlPreset.label} è mensilizzato, ma <strong>il lavoro a chiamata
              non lo è</strong>: non esiste un monte ore fisso da retribuire ogni mese, si
              paga quello che si lavora. Del CCNL restano i contributi, non l'orario.
            </p>
          )}
          <div className="form-group">
            <label className="form-label" htmlFor="daily-ot">Soglia straordinario giornaliera (ore)</label>
            <input
              id="daily-ot"
              type="number"
              className="form-input"
              min="0"
              max="24"
              step="any"
              placeholder="es. 8"
              value={form.dailyOvertimeThreshold || ''}
              onChange={set('dailyOvertimeThreshold')}
            />
          </div>
        </>
      )}

      {/* Il reddito annuo previsto serve a tutti, non solo a chi è a
          chiamata: decide aliquota, detrazioni e bonus. Automatico va bene
          finché le ore sono regolari, ma su lavoro a turni la previsione
          può sbagliare di parecchio, e qui la si corregge. */}
      <div className="form-group">
        <label className="form-label" htmlFor="annual-manual">Reddito annuo lordo previsto (opzionale)</label>
        <div className="input-with-symbol">
          <span className="input-symbol">€</span>
          <input
            id="annual-manual"
            type="text"
            inputMode="decimal"
            className="form-input form-input--with-symbol"
            placeholder="es. 14000"
            value={form.annualGrossManual}
            onChange={set('annualGrossManual')}
          />
        </div>
        <p className="form-hint">
          Da qui dipendono aliquota IRPEF, detrazioni e bonus. Se lo lasci vuoto viene stimato
          da solo, prendendo il più alto fra la proiezione da contratto e i turni già inseriti
          annualizzati. Compilalo se sai che il resto dell'anno sarà diverso dai mesi appena
          passati — con i turni capita spesso.
        </p>
      </div>
    </details>
  );
}

// Maggiorazioni
export function SezioneMaggiorazioni({ form, set, setForm, controllaMagg, avvisoMagg, ccnlPreset, weeklyHours, mensilizzato, oreMensili, fasciaCcnl, fasciaDiversaDalCcnl, fullTimeWeeklyHours, haStraordinari, settings, setSaved }) {
  return (
    <details className="settings-section">
      <summary className="settings-section-title"><Icona nome="crescita" /> Maggiorazioni <ValoreSezione testo={riassuntoMaggiorazioni(form)} /></summary>
      <p className="settings-section-desc">
        Domenicale e festivo vengono applicate <strong>automaticamente</strong> ai turni di
        domenica e nelle festività nazionali (incluse Pasqua e Pasquetta). Gli straordinari
        si applicano alle ore oltre la soglia
        {form.onCall ? ' giornaliera' : mensilizzato ? ' mensile da contratto' : ' settimanale da contratto'}. Per altre maggiorazioni
        (notturni…) usa la percentuale manuale sul singolo turno.
      </p>

      <div className="form-group">
        <label className="form-label" htmlFor="sunday-surcharge">Maggiorazione domenicale (%)</label>
        <div className="input-with-symbol">
          <span className="input-symbol">%</span>
          <input
            id="sunday-surcharge"
            type="number"
            className="form-input form-input--with-symbol"
            min="0"
            max="200"
            step="any"
            placeholder="es. 30"
            value={form.sundaySurchargePct || ''}
            onChange={set('sundaySurchargePct')}
            onBlur={controllaMagg('sundaySurchargePct')}
          />
        </div>
        {avvisoMagg('sundaySurchargePct')}
      </div>

      <div className="form-group">
        <label className="form-label" htmlFor="holiday-surcharge">Maggiorazione festivi (%)</label>
        <div className="input-with-symbol">
          <span className="input-symbol">%</span>
          <input
            id="holiday-surcharge"
            type="number"
            className="form-input form-input--with-symbol"
            min="0"
            max="200"
            step="any"
            placeholder="es. 50"
            value={form.holidaySurchargePct || ''}
            onChange={set('holidaySurchargePct')}
            onBlur={controllaMagg('holidaySurchargePct')}
          />
        </div>
        {avvisoMagg('holidaySurchargePct')}
      </div>

      <div className="form-group">
        <label className="form-label" htmlFor="holiday-sunday-mode">Se un festivo cade di domenica</label>
        <select
          id="holiday-sunday-mode"
          className="form-input"
          value={form.holidaySundayMode}
          onChange={set('holidaySundayMode')}
        >
          <option value="max">Applica solo la più alta</option>
          <option value="sum">Somma festivo + domenicale</option>
          <option value="holiday">Solo festivo</option>
        </select>
        <p className="form-hint">Dipende dal CCNL: alcuni cumulano le due maggiorazioni, altri no.</p>
      </div>

      <div className="form-group">
        <label className="form-label" htmlFor="night-surcharge">Maggiorazione notturna (%)</label>
        <div className="input-with-symbol">
          <span className="input-symbol">%</span>
          <input
            id="night-surcharge"
            type="number"
            className="form-input form-input--with-symbol"
            min="0"
            max="200"
            step="any"
            placeholder="es. 20"
            value={form.nightSurchargePct || ''}
            onChange={set('nightSurchargePct')}
            onBlur={controllaMagg('nightSurchargePct')}
          />
        </div>
        {avvisoMagg('nightSurchargePct')}
        <p className="form-hint">
          Si applica <strong>alle sole ore che cadono nella fascia</strong>, non a tutto il
          turno: un 20:00–02:00 ha quattro ore notturne e due diurne. Lascia vuoto se il tuo
          contratto non la prevede.
        </p>
      </div>

      {form.nightSurchargePct > 0 && (
        <>
          <div className="form-group">
            <label className="form-label">Fascia notturna</label>
            <div className="form-row">
              <input
                type="time"
                className="form-input"
                aria-label="Inizio della fascia notturna"
                value={form.nightStart}
                onChange={set('nightStart')}
              />
              <input
                type="time"
                className="form-input"
                aria-label="Fine della fascia notturna"
                value={form.nightEnd}
                onChange={set('nightEnd')}
              />
            </div>
            {fasciaCcnl && fasciaDiversaDalCcnl && (
              <p className="form-hint form-hint--warn">
                <Icona nome="avviso" /> Il contratto <strong>{ccnlPreset.label}</strong> usa la fascia{' '}
                <strong>{fasciaCcnl.inizio}–{fasciaCcnl.fine}</strong>, diversa da quella
                qui sopra. Se l'hai copiata dal tuo cedolino tienila com'è — la busta
                batte il contratto. Altrimenti{' '}
                <button
                  type="button"
                  className="linklike"
                  onClick={() => {
                    setForm(f => ({ ...f, nightStart: fasciaCcnl.inizio, nightEnd: fasciaCcnl.fine }));
                    setSaved(false);
                  }}
                >
                  usa quella del contratto
                </button>.
              </p>
            )}
            <p className="form-hint">
              <strong>22:00–06:00</strong> è la fascia di legge, e vale per vigilanza,
              commercio e metalmeccanici.{' '}
              <strong>Nel turismo non è questa</strong>, e non lo è di sicuro: lì comincia
              più tardi e cambia da settore a settore — si trovano 23:00, 23:30 e 24:00 —
              e non coincide nemmeno fra i vari contratti firmati sotto quel nome. L'app
              parte dalle 23:00, che è il più prudente fra i valori plausibili.{' '}
              <strong>Copiala dal tuo cedolino</strong>: è l'unico posto dove il numero è
              quello vero.
            </p>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="night-cumulo">Se il turno notturno è anche domenica o festivo</label>
            <select
              id="night-cumulo"
              className="form-input"
              value={form.nightCumuloMode}
              onChange={set('nightCumuloMode')}
            >
              <option value="max">Applica solo la più alta</option>
              <option value="somma">Somma notturna + domenicale/festiva</option>
            </select>
            <p className="form-hint">
              Quasi tutti i CCNL non cumulano: la maggiorazione più alta assorbe la più bassa.
              Scegli la somma solo se hai un accordo aziendale che lo prevede davvero.
            </p>
          </div>
        </>
      )}

      <div className="form-group">
        <label className="form-label" htmlFor="patron-saint">Santo patrono (festività locale)</label>
        <input
          id="patron-saint"
          type="date"
          className="form-input"
          value={form.patronSaintDate ? `2000-${form.patronSaintDate}` : ''}
          onChange={(e) => {
            setForm(f => ({ ...f, patronSaintDate: e.target.value ? e.target.value.slice(5) : '' }));
            setSaved(false);
          }}
        />
        <p className="form-hint">Opzionale. Conta solo giorno e mese (es. 29/06 Roma, 07/12 Milano).</p>
      </div>

      <div className="form-group">
        <label className="form-label" htmlFor="overtime-surcharge">
          {form.onCall ? 'Maggiorazione straordinari (%)' : 'Maggiorazione supplementari (%)'}
        </label>
        <div className="input-with-symbol">
          <span className="input-symbol">%</span>
          <input
            id="overtime-surcharge"
            type="number"
            className="form-input form-input--with-symbol"
            min="0"
            max="200"
            step="any"
            placeholder="es. 15"
            value={form.overtimeSurchargePct || ''}
            onChange={set('overtimeSurchargePct')}
            onBlur={controllaMagg('overtimeSurchargePct')}
          />
        </div>
        {avvisoMagg('overtimeSurchargePct')}
        <p className="form-hint">
          {form.onCall
            ? `Applicata alle ore oltre le ${parseNum(form.dailyOvertimeThreshold) || 0}h giornaliere.`
            : mensilizzato
              ? `Applicata alle ore oltre le ${oreMensili}h del mese${haStraordinari ? '' : ' (contratto mensilizzato)'}.`
              : `Applicata alle ore oltre le ${weeklyHours || 0}h settimanali da contratto.`}
          {!form.onCall && haStraordinari && ' Oltre il full-time scattano gli straordinari, sotto.'}
        </p>
      </div>

      {!form.onCall && (
        <div className="form-group">
          <label className="form-label" htmlFor="straordinario-surcharge">
            Maggiorazione straordinari (%)
          </label>
          <div className="input-with-symbol">
            <span className="input-symbol">%</span>
            <input
              id="straordinario-surcharge"
              type="number"
              className="form-input form-input--with-symbol"
              min="0"
              max="200"
              step="any"
              placeholder="es. 30"
              value={form.straordinarioSurchargePct}
              onChange={set('straordinarioSurchargePct')}
            onBlur={controllaMagg('straordinarioSurchargePct')}
            />
          </div>
        {avvisoMagg('straordinarioSurchargePct')}
          <p className="form-hint">
            {haStraordinari
              ? `Applicata alle ore oltre le ${fullTimeWeeklyHours || 0}h della settimana, anche col contratto mensilizzato.`
              : 'Imposta le ore full-time sopra per attivare questa soglia.'}
            {' '}Vuoto = stessa aliquota dei supplementari.
          </p>
        </div>
      )}
    </details>
  );
}

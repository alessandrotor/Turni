// Impostazioni, gruppo «Il tuo contratto» (e la lettura del tabellone): paga
// oraria, contratto, tredicesima e quattordicesima, nome nel tabellone. Usciti
// da Settings.jsx con lo snellimento di novembre 2026: lo stato e il
// salvataggio restano là, qui si disegna. Ogni sezione da chiusa mostra il suo
// valore (utils/riassunto-impostazioni.js), così si apre solo per cambiarlo.

import { formatCurrency, parseNum } from '../motore/pay';
import { FASCE_DIPENDENTI } from '../motore/contributi-legge';
import CcnlPicker from './CcnlPicker';
import Icona from './Icona';
import ValoreSezione from './ValoreSezione';
import { riassuntoPaga, riassuntoContratto, riassuntoMensilita, riassuntoNome } from '../utils/riassunto-impostazioni';

export function PagaOraria({ form, set, setCheck, hourlyRate, weeklyHours, weeklyPay, monthlyPay, ccnlPreset }) {
  return (
    <details className="settings-section" open={!(parseNum(form.hourlyRate) > 0)}>
      <summary className="settings-section-title"><Icona nome="soldi" /> Paga oraria <ValoreSezione testo={riassuntoPaga(form)} /></summary>
      <p className="settings-section-desc">
        Inserisci la tua paga oraria lorda <strong>attuale</strong>. È quella usata per i
        turni di oggi e futuri. Se durante l'anno hai avuto un aumento, registra le paghe
        precedenti nel blocco <strong>Avanzate</strong> qui sotto. Puoi usare la virgola per i decimali (es. 9,3542).
      </p>

      <div className="form-group">
        <label className="form-label" htmlFor="hourly-rate">Paga oraria attuale (€/ora)</label>
        <div className="input-with-symbol">
          <span className="input-symbol">€</span>
          <input
            id="hourly-rate"
            type="text"
            inputMode="decimal"
            className="form-input form-input--with-symbol"
            placeholder="0,00"
            value={form.hourlyRate}
            onChange={set('hourlyRate')}
          />
        </div>
      </div>

      {/* Anteprima settimanale/mensile: ha senso solo con un orario da
          contratto. A chiamata le ore settimanali non esistono — quelle in
          memoria sono il default a 40 — e mostrare «per 40h/settimana» a chi
          lavora quando lo chiamano è una mensilità inventata. Il motore del
          netto lo sa già: monthlyBaseGross ritorna 0 per onCall. */}
      {hourlyRate > 0 && form.onCall && (
        <p className="form-hint">
          A chiamata la paga oraria è l'unico dato certo: quanto entra in un mese
          dipende dai turni, e lo trovi sul calendario.
        </p>
      )}

      {hourlyRate > 0 && !form.onCall && (
        <div className="pay-preview">
          <div className="pay-preview-row">
            <span>Per {weeklyHours}h/settimana:</span>
            <strong>{formatCurrency(weeklyPay)}</strong>
          </div>
          <div className="pay-preview-row">
            {/* Il divisore NON è sempre 4,33: il Turismo usa 4,3 (103,20 h
                al mese su 24 settimanali). Scriverlo fisso faceva leggere
                "×4,33" accanto a un importo calcolato con 4,3. */}
            <span>Stima mensile (×{String(Number(ccnlPreset.monthlyHoursFactor.toFixed(2))).replace('.', ',')}):</span>
            <strong>{formatCurrency(monthlyPay)}</strong>
          </div>
          <p className="pay-preview-note">
            * Importi lordi stimati. Non include straordinari, indennità, detrazioni fiscali o contributi.
          </p>
        </div>
      )}

      {/* Sta qui, sotto la paga oraria, e non in una sezione «aspetto»: è
          da questo numero che dipendono gli importi che si accendono, e chi
          ha appena scritto la paga oraria è esattamente chi vuole vedere
          quanto vale un turno. */}
      <label className="check-row">
        <input
          type="checkbox"
          checked={form.mostraEuroPerTurno}
          onChange={setCheck('mostraEuroPerTurno')}
        />
        <span>Mostra quanto vale ogni turno sul calendario</span>
      </label>
      <p className="form-hint">
        Sulla griglia compare l'importo di ogni giornata, nell'agenda quello di ogni turno
        con la sua scomposizione (base, notturno, domenicale, supplementare). Il totale del
        mese resta comunque in cima al calendario. Sono importi <strong>lordi</strong>:
        quello che finisce in busta prima delle trattenute.
      </p>
    </details>
  );
}

export function SezioneContratto({ form, set, setCheck, setForm, setSaved, ccnlPreset, contributiLegge, fmtPct }) {
  return (
    <details className="settings-section settings-section--beta">
      <summary className="settings-section-title"><Icona nome="contratto" /> Contratto (beta) <ValoreSezione testo={riassuntoContratto(form, ccnlPreset.label || ccnlPreset.nome)} /></summary>
      <p className="settings-section-desc">
        Oltre all'IVS (9,19%) quasi tutti i contratti prevedono trattenute minori — FIS, CIGS,
        Ente Bilaterale — che pesano qualche euro al mese e che senza il contratto non si possono
        indovinare. Il CCNL determina anche il <strong>divisore orario</strong> con cui si calcola
        la mensilità (e quindi 13ª e 14ª).
      </p>

      <div className="form-group">
        <label className="form-label" htmlFor="ccnl">Contratto</label>
        <CcnlPicker
          id="ccnl"
          value={form.ccnl}
          onChange={(codice) => { setForm(f => ({ ...f, ccnl: codice })); setSaved(false); }}
        />
        <p className="form-hint">
          {form.ccnl
            ? (ccnlPreset.verificato ? 'Contratto verificato su busta reale.' : 'Contratto selezionato.')
            : 'Digita e scegli dall\'elenco. Sono elencati i CCNL vigenti dall\'archivio CNEL.'}
        </p>
        {form.ccnl && ccnlPreset.note && (
          <p className="form-hint">ℹ️ {ccnlPreset.note}</p>
        )}
      </div>

      <div className="form-group">
        <label className="form-label" htmlFor="contract-end">Il contratto finisce il (se ha una fine)</label>
        <input id="contract-end" type="date" className="form-input" min={form.hireDate || undefined}
          value={form.contractEndDate} onChange={set('contractEndDate')} />
        <p className="form-hint">
          Da lì in poi non prevedo più paga, 13ª, 14ª e detrazioni. Se te lo rinnovano, sposta la data.
          TFR e ferie non godute non sono compresi.
        </p>
        {form.contractEndDate && (
          <>
            <label className="check-row">
              <input type="checkbox" checked={form.tempoDeterminato} onChange={setCheck('tempoDeterminato')} />
              <span>È un contratto a tempo determinato</span>
            </label>
            <p className="form-hint">
              Cambia il conguaglio: la detrazione minima è 1.380 € invece di 690. È la regola di legge,
              non ancora controllata su una busta.
            </p>
          </>
        )}
      </div>

      {ccnlPreset.ammortizzatori && (
        <div className="form-group">
          <label className="form-label" htmlFor="azienda-dipendenti">Dipendenti dell'azienda</label>
          <select
            id="azienda-dipendenti"
            className="form-input"
            value={form.aziendaDipendenti}
            onChange={set('aziendaDipendenti')}
          >
            {FASCE_DIPENDENTI.map(f => (
              <option key={f.id} value={f.id}>{f.label}</option>
            ))}
          </select>
          <p className="form-hint">
            Serve davvero: FIS e CIGS sono contributi di <strong>legge</strong>, non del
            contratto, e cambiano a scaglioni. Il FIS passa da 0,50% a 0,80% oltre i 5
            dipendenti, e la CIGS si paga <strong>solo oltre i 15</strong>. Lo stesso CCNL,
            in un'azienda piccola, trattiene meno.
          </p>
        </div>
      )}

      {contributiLegge.length > 0 || ccnlPreset.contributiExtra.length > 0 || ccnlPreset.enteBilaterale ? (
        <>
          <p className="form-hint">Trattenute aggiuntive applicate alla stima del netto:</p>
          <ul className="settings-list">
            {contributiLegge.map(c => (
              <li key={c.label}>
                {c.label} — {fmtPct(c.pct)}% del lordo <em>(di legge, per fascia dimensionale)</em>
              </li>
            ))}
            {ccnlPreset.contributiExtra.map(c => (
              <li key={c.label}>{c.label} — {fmtPct(c.pct)}% del lordo</li>
            ))}
            {ccnlPreset.enteBilaterale && (
              <li>
                {ccnlPreset.enteBilaterale.label} — {fmtPct(ccnlPreset.enteBilaterale.pct)}%
                della retribuzione contrattuale
              </li>
            )}
          </ul>
        </>
      ) : (
        <p className="form-hint">Nessuna trattenuta aggiuntiva: viene applicato il solo IVS 9,19%.</p>
      )}

      {form.ccnl && !ccnlPreset.verificato && (
        <p className="form-hint">
          <Icona nome="avviso" /> Aliquote indicative, <strong>non riscontrate su una busta reale</strong>. Se hai il
          cedolino sotto mano, confronta le voci: dove non tornano, il dato giusto è quello.
        </p>
      )}
    </details>
  );
}

export function SezioneMensilita({ form, set, setCheck }) {
  return (
    <details className="settings-section">
      <summary className="settings-section-title"><Icona nome="regalo" /> Mensilità in più <ValoreSezione testo={riassuntoMensilita(form)} /></summary>
      <p className="settings-section-desc">
        {/* Lo spazio esplicito serve: JSX mangia il ritorno a capo fra un
            tag e il testo della riga dopo, e si leggeva «tredicesimaarriva». */}
        Attiva le mensilità aggiuntive previste dal tuo CCNL. La <strong>tredicesima</strong>{' '}
        arriva di solito a dicembre, la <strong>quattordicesima</strong> a giugno; ciascuna vale circa una
        mensilità (ore settimanali × paga oraria). Vengono incluse nel reddito annuo (quindi
        nell'aliquota fiscale) e mostrate nel mese in cui arrivano.
      </p>
      {/* Senza ore contrattuali la mensilità vale 0 (monthlyBaseGross ritorna
          0 per onCall): le caselle resterebbero due interruttori che non
          accendono niente, e va detto invece di lasciarlo scoprire. */}
      {form.onCall && (
        <p className="settings-section-desc">
          Lavorando a chiamata non ci sono ore contrattuali da cui ricavare l'importo:
          queste caselle non cambiano il calcolo. Se in busta ti arriva un rateo,
          segnalo come <strong>bonus del mese</strong> nel mese in cui lo prendi.
        </p>
      )}

      <label className="check-row">
        <input
          type="checkbox"
          checked={form.hasTredicesima}
          onChange={setCheck('hasTredicesima')}
        />
        <span>Tredicesima ({form.meseTredicesima === '10' ? 'novembre' : 'dicembre'})</span>
      </label>

      {/* Di solito a dicembre; qualche datore la paga a novembre. È un'eventualità:
          chi non la tocca resta a dicembre, come prima. → check-tredicesima-novembre.mjs */}
      {form.hasTredicesima && (
        <div className="form-group">
          <label className="form-label" htmlFor="mese-tredicesima">La tredicesima arriva a</label>
          <select id="mese-tredicesima" className="form-input" value={form.meseTredicesima} onChange={set('meseTredicesima')}>
            <option value="11">dicembre (di solito)</option>
            <option value="10">novembre</option>
          </select>
        </div>
      )}

      <label className="check-row">
        <input
          type="checkbox"
          checked={form.hasQuattordicesima}
          onChange={setCheck('hasQuattordicesima')}
        />
        <span>Quattordicesima (giugno)</span>
      </label>

      {(form.hasTredicesima || form.hasQuattordicesima) && (
        <div className="form-group">
          <label className="form-label" htmlFor="hire-date">Data di assunzione</label>
          <input
            id="hire-date"
            type="date"
            className="form-input"
            value={form.hireDate}
            onChange={set('hireDate')}
          />
          <p className="form-hint">
            Serve per il <strong>rateo</strong>: la mensilità aggiuntiva si matura in dodicesimi,
            la quattordicesima da luglio a giugno e la tredicesima nell'anno solare. Chi è assunto
            da sei mesi ne prende metà. Un mese conta solo se lavorato per almeno 15 giorni.
            Lascia vuoto per calcolare sempre la mensilità piena.
          </p>
        </div>
      )}
    </details>
  );
}

export function TurniDaImmagine({ form, set }) {
  return (
    <details className="settings-section">
      <summary className="settings-section-title"><Icona nome="fotocamera" /> Turni da un'immagine <ValoreSezione testo={riassuntoNome(form)} /></summary>
      <p className="settings-section-desc">
        L'immagine del tabellone si legge sul telefono e non viene inviata a nessuno.
        Della tabella si leggono solo le righe col tuo nome.
      </p>
      <label className="form-label" htmlFor="worker-name">Il tuo nome nel tabellone</label>
      <input id="worker-name" className="form-input" value={form.workerName} onChange={set('workerName')} placeholder="come è scritto sul foglio" />
      <p className="form-hint">Nessuna statistica d'uso viene raccolta: non c'è niente da spegnere.</p>
    </details>
  );
}

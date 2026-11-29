import { useState, useEffect, useRef } from 'react';
import { formatCurrency, parseNum } from '../motore/pay';
import { getContratto } from '../utils/ccnl-elenco';
import { FASCE_DIPENDENTI, FASCIA_DEFAULT, contributiDiLegge } from '../motore/contributi-legge';
import CcnlPicker from './CcnlPicker';
import SezionePrevidenza, { formPrevidenza, salvaPrevidenza } from './SezionePrevidenza';
import { statoConfigurazione } from '../utils/configurazione';
import { modoTrattamentoIntegrativo } from '../motore/net';
import { ENABLE_NET_CALC } from '../config/features';
import { genId } from '../utils/id';
import useOccupato from '../hooks/useOccupato';
import { minutiGiornoAssenza } from '../motore/assenze';
import { fasciaNotturnaRisolta, CUMULO_DEFAULT } from '../motore/notturno';
import { normalizzaMaggiorazione, messaggioMaggiorazione } from '../utils/maggiorazioni';
import SezioneBackup from './SezioneBackup';
import { PagheFisse, VociFisse, TrattenuteFisse } from './SezioniVoci';
import { OrarioLavoro, SezioneMaggiorazioni } from './SezioniLavoro';
import { SezioneAssenze, SezioneReddito, SezioneTfr, SezioneAddizionali } from './SezioniFisco';
import Icona from './Icona';

// Mostra un numero salvato come stringa con la virgola (vuoto se 0/assente).
const toInput = (n) => (n === '' || n == null || !Number(n) ? '' : String(Number(n)).replace('.', ','));

// Mese di riferimento del montante, 'YYYY-MM' per <input type="month">, in ora LOCALE
// (`toISOString()` è UTC e il 1° del mese restituiva il mese prima).
const currentMonthValue = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

export default function Settings({ settings, onSave, datiInMemoria = null }) { // datiInMemoria: vedi `datiDelBackup`
  const [form, setForm] = useState({
    hourlyRate: toInput(settings.hourlyRate),
    expectedWeeklyHours: settings.expectedWeeklyHours ?? 40,
    fullTimeWeeklyHours: settings.fullTimeWeeklyHours ?? 40,
    sundaySurchargePct: settings.sundaySurchargePct ?? 0,
    overtimeSurchargePct: settings.overtimeSurchargePct ?? 0,
    straordinarioSurchargePct: settings.straordinarioSurchargePct === '' || settings.straordinarioSurchargePct == null
      ? '' : toInput(settings.straordinarioSurchargePct),
    holidaySurchargePct: settings.holidaySurchargePct ?? 0,
    holidaySundayMode: settings.holidaySundayMode || 'max',
    nightSurchargePct: settings.nightSurchargePct ?? 0,
    // Se l'utente non ha scelto, i campi partono dalla fascia del suo contratto.
    nightStart: fasciaNotturnaRisolta(settings).inizio,
    nightEnd: fasciaNotturnaRisolta(settings).fine,
    nightCumuloMode: settings.nightCumuloMode || CUMULO_DEFAULT,
    patronSaintDate: settings.patronSaintDate || '',
    priorTaxableIncome: toInput(settings.priorTaxableIncome),
    // Mese fino al quale il montante comprende i turni: lo sceglie l'utente (dedurlo dalla
    // data di salvataggio sbagliava di un mese).
    priorIncomeMonth: (settings.priorIncomeDate || '').slice(0, 7) || currentMonthValue(),
    onCall: !!settings.onCall,
    annualGrossManual: toInput(settings.annualGrossManual),
    dailyOvertimeThreshold: settings.dailyOvertimeThreshold ?? '',
    hasTredicesima: !!settings.hasTredicesima,
    hasQuattordicesima: !!settings.hasQuattordicesima,
    hireDate: settings.hireDate || '',
    workerName: settings.workerName || '',
    ccnl: settings.ccnl || '',
    aziendaDipendenti: settings.aziendaDipendenti || FASCIA_DEFAULT,
    tfrInBusta: !!settings.tfrInBusta,
    tfrTaxRate: settings.tfrTaxRate === '' || settings.tfrTaxRate == null ? '' : toInput(settings.tfrTaxRate),
    previousRates: (Array.isArray(settings.previousRates) ? settings.previousRates : []).map(c => ({
      id: c.id ?? genId(),
      until: c.until ?? '',
      rate: toInput(c.rate),
    })),
    fixedMonthlyItems: (Array.isArray(settings.fixedMonthlyItems) ? settings.fixedMonthlyItems : []).map(v => ({
      id: v.id ?? genId(),
      label: v.label ?? '',
      amount: toInput(v.amount),
    })),
    fixedMonthlyDeductions: (Array.isArray(settings.fixedMonthlyDeductions) ? settings.fixedMonthlyDeductions : []).map(v => ({
      id: v.id ?? genId(),
      label: v.label ?? '',
      amount: toInput(v.amount),
    })),
    mostraEuroPerTurno: !!settings.mostraEuroPerTurno,
    monthlyBonusAmount: toInput(settings.monthlyBonusAmount),
    addRegionalePct: toInput(settings.addRegionalePct),
    addComunalePct: toInput(settings.addComunalePct),
    addizionaliAltrove: !!settings.addizionaliAltrove,
    noAddizionali: !!settings.noAddizionali,
    tiModo: modoTrattamentoIntegrativo(settings),
    tiProjectionMode: settings.tiProjectionMode === 'ytd' ? 'ytd' : 'stimato',
    workingDaysPerWeek: toInput(settings.workingDaysPerWeek ?? 6),
    absenceDailyHours: settings.absenceDailyHours === '' || settings.absenceDailyHours == null
      ? '' : toInput(settings.absenceDailyHours),
    malattiaCarenzaGiorni: toInput(settings.malattiaCarenzaGiorni ?? 3),
    malattiaCarenzaPct: toInput(settings.malattiaCarenzaPct ?? 0),
    malattiaPct: toInput(settings.malattiaPct ?? 100),
    ...formPrevidenza(settings),
  });
  const [saved, setSaved] = useState(false);
  // Il timer del messaggio "Salvato!" va annullato allo smontaggio: cambiando
  // vista entro 2 secondi si aggiornerebbe lo stato di un componente sparito.
  const savedTimer = useRef(null);
  useEffect(() => () => clearTimeout(savedTimer.current), []);

  const set = (field) => (e) => {
    setForm(f => ({ ...f, [field]: e.target.value }));
    setSaved(false);
  };

  const setCheck = (field) => (e) => {
    setForm(f => ({ ...f, [field]: e.target.checked }));
    setSaved(false);
  };

  // Per le sezioni a righe (SezioniVoci.jsx): cambia il modulo e lo segna come non salvato.
  const aggiorna = (fn) => {
    setForm(fn);
    setSaved(false);
  };

  // Le percentuali si normalizzano quando si LASCIA il campo, non mentre si scrive (regola
  // in utils/maggiorazioni.js).
  const [avvisiMagg, setAvvisiMagg] = useState({});
  const controllaMagg = (field) => () => {
    const esito = normalizzaMaggiorazione(form[field]);
    if (esito.convertito) {
      setForm(f => ({ ...f, [field]: esito.valore }));
      setSaved(false);
    }
    setAvvisiMagg(a => ({ ...a, [field]: messaggioMaggiorazione(esito) }));
  };
  const avvisoMagg = (field) => (avvisiMagg[field]
    ? <p className="form-hint form-hint--attenzione"><Icona nome="avviso" /> {avvisiMagg[field]}</p>
    : null);


  // VALIDAZIONE NOSTRA: il form ha sedici `<details>` quasi tutti chiusi, e un campo invalido
  // in una sezione chiusa farebbe annullare l'invio dal browser SENZA messaggio. Si trova il
  // primo campo che non va, SI APRE la sezione, ci si porta il fuoco e solo allora si chiede
  // al browser di dirlo. Gli `step="any"` evitano di rifiutare valori legittimi (37,25 ore,
  // 66,66%, 6,67).
  function mostraIlProblema(modulo) {
    const storto = [...modulo.elements].find((el) => el.willValidate && !el.checkValidity());
    if (!storto) return false;

    // `<details>` non è controllato da React: aprirlo dal DOM regge fino al prossimo render.
    for (let n = storto.parentElement; n; n = n.parentElement) {
      if (n.tagName === 'DETAILS') n.open = true;
    }

    storto.scrollIntoView({ block: 'center', behavior: 'smooth' });
    storto.focus({ preventScroll: true });
    storto.reportValidity();
    return true;
  }

  const handleSubmit = (e) => {
    e.preventDefault();
    if (mostraIlProblema(e.currentTarget)) return;

    const previousRates = form.previousRates
      .filter(c => c.until && parseNum(c.rate) > 0)
      .map(c => ({ id: c.id, until: c.until, rate: parseNum(c.rate) }))
      .sort((a, b) => a.until.localeCompare(b.until));

    const fixedMonthlyItems = form.fixedMonthlyItems
      .filter(v => parseNum(v.amount) > 0)
      .map(v => ({ id: v.id, label: (v.label || '').trim() || 'Voce fissa', amount: parseNum(v.amount) }));

    const fixedMonthlyDeductions = form.fixedMonthlyDeductions
      .filter(v => parseNum(v.amount) > 0)
      .map(v => ({ id: v.id, label: (v.label || '').trim() || 'Trattenuta fissa', amount: parseNum(v.amount) }));

    // Montante: il mese di riferimento lo sceglie l'utente. Si conserva come data ISO al primo
    // del mese (il resto dell'app usa 'YYYY-MM' via slice); azzerato se il montante va a 0.
    const newMontante = parseNum(form.priorTaxableIncome);
    const month = /^\d{4}-\d{2}$/.test(form.priorIncomeMonth)
      ? form.priorIncomeMonth
      : currentMonthValue();
    const priorIncomeDate = newMontante > 0 ? `${month}-01` : '';

    onSave({
      hourlyRate: parseNum(form.hourlyRate),
      expectedWeeklyHours: parseNum(form.expectedWeeklyHours),
      fullTimeWeeklyHours: parseNum(form.fullTimeWeeklyHours),
      sundaySurchargePct: parseNum(form.sundaySurchargePct),
      overtimeSurchargePct: parseNum(form.overtimeSurchargePct),
      straordinarioSurchargePct: form.straordinarioSurchargePct === '' ? '' : parseNum(form.straordinarioSurchargePct),
      holidaySurchargePct: parseNum(form.holidaySurchargePct),
      holidaySundayMode: form.holidaySundayMode,
      nightSurchargePct: parseNum(form.nightSurchargePct),
      nightStart: form.nightStart || '',
      nightEnd: form.nightEnd || '',
      nightCumuloMode: form.nightCumuloMode,
      patronSaintDate: form.patronSaintDate,
      priorTaxableIncome: newMontante,
      priorIncomeDate,
      onCall: form.onCall,
      annualGrossManual: parseNum(form.annualGrossManual),
      dailyOvertimeThreshold: parseNum(form.dailyOvertimeThreshold),
      hasTredicesima: form.hasTredicesima,
      hasQuattordicesima: form.hasQuattordicesima,
      hireDate: form.hireDate,
      workerName: form.workerName.trim(),
      ccnl: form.ccnl,
      aziendaDipendenti: form.aziendaDipendenti,
      tfrInBusta: form.tfrInBusta,
      tfrTaxRate: form.tfrTaxRate === '' ? '' : parseNum(form.tfrTaxRate),
      previousRates,
      fixedMonthlyItems,
      fixedMonthlyDeductions,
      mostraEuroPerTurno: !!form.mostraEuroPerTurno,
      monthlyBonusAmount: parseNum(form.monthlyBonusAmount),
      monthlyBonus: settings.monthlyBonus || {}, // gestito dal calendario, va preservato
      addRegionalePct: parseNum(form.addRegionalePct),
      addComunalePct: parseNum(form.addComunalePct),
      addizionaliAltrove: form.addizionaliAltrove,
      noAddizionali: form.noAddizionali,
      tiModo: form.tiModo,
      // Il vecchio campo si allinea, per non lasciare due verità nei dati.
      noTrattamentoIntegrativo: form.tiModo === 'mai',
      tiProjectionMode: form.tiProjectionMode,
      workingDaysPerWeek: parseNum(form.workingDaysPerWeek),
      absenceDailyHours: form.absenceDailyHours === '' ? '' : parseNum(form.absenceDailyHours),
      malattiaCarenzaGiorni: parseNum(form.malattiaCarenzaGiorni),
      malattiaCarenzaPct: parseNum(form.malattiaCarenzaPct),
      malattiaPct: parseNum(form.malattiaPct),
      ...salvaPrevidenza(form),
    });
    ultimoSalvato.current = JSON.stringify(form);
    setSaved(true);
    clearTimeout(savedTimer.current);
    savedTimer.current = setTimeout(() => setSaved(false), 2000);
  };

  // Modifiche non salvate: l'app non deve ricaricarsi per un aggiornamento (utils/occupato.js).
  // Si confronta lo stato con l'ultimo salvato invece di alzare una bandierina in ognuno dei
  // punti che toccano il form.
  const ultimoSalvato = useRef(null);
  const istantanea = JSON.stringify(form);
  if (ultimoSalvato.current === null) ultimoSalvato.current = istantanea;
  useOccupato('impostazioni', istantanea !== ultimoSalvato.current);

  const ccnlPreset = getContratto(form.ccnl);
  // Le aliquote degli ammortizzatori non stanno nel CCNL: si ricavano dalla
  // fascia dimensionale scelta qui sopra, così l'elenco mostra quelle vere.
  const contributiLegge = contributiDiLegge(
    { aziendaDipendenti: form.aziendaDipendenti },
    ccnlPreset.ammortizzatori,
  );
  // 0,2666… non va mostrato per intero: due decimali bastano, e gli interi
  // restano interi (0,30 e non 0,3000).
  const fmtPct = (pct) => String(Number(Number(pct).toFixed(2))).replace('.', ',');
  // Dai settings salvati, non dal form: un elenco che cambia mentre si digita è rumore.
  const statoConfig = statoConfigurazione(settings);

  const hourlyRate = parseNum(form.hourlyRate);
  const weeklyHours = parseNum(form.expectedWeeklyHours);
  const weeklyPay = hourlyRate * weeklyHours;
  // Stessa base della mensilità usata dal motore: il divisore orario dipende dal CCNL.
  const monthlyPay = weeklyPay * ccnlPreset.monthlyHoursFactor;
  // Contratto mensilizzato (es. Turismo): le ore contrattuali sono un numero
  // fisso al mese e il supplementare si conta su quello, non sulla settimana.
  const mensilizzato = !form.onCall && ccnlPreset.mensilizzato;
  const oreMensili = (weeklyHours * ccnlPreset.monthlyHoursFactor).toFixed(2).replace('.', ',');
  // Ore di una giornata non lavorata calcolate dal contratto, mostrate come
  // suggerimento accanto al campo che le può sovrascrivere.
  const oreAssenzaCalcolate = (
    minutiGiornoAssenza({
      expectedWeeklyHours: weeklyHours,
      workingDaysPerWeek: parseNum(form.workingDaysPerWeek),
    }) / 60
  ).toFixed(2).replace('.', ',');
  // Fascia notturna del contratto scelto, e se quella impostata se ne discosta. Non si allinea
  // da sola: chi ha copiato gli orari dal cedolino ha ragione anche se il contratto dice altro.
  const fasciaCcnl = ccnlPreset.fasciaNotturna;
  const fasciaDiversaDalCcnl = !!fasciaCcnl
    && (form.nightStart !== fasciaCcnl.inizio || form.nightEnd !== fasciaCcnl.fine);
  const fullTimeWeeklyHours = parseNum(form.fullTimeWeeklyHours);
  // Soglia degli straordinari attiva solo se il full-time supera davvero le
  // ore da contratto: altrimenti (già full-time) non c'è fascia intermedia.
  const haStraordinari = !form.onCall && fullTimeWeeklyHours > weeklyHours;

  return (
    <div className="settings-page">
      <h1 className="page-title">Impostazioni</h1>

      {/* Quello che manca, generato dalla stessa funzione che governa gli
          avvisi altrove (utils/configurazione.js). Un elenco scritto a mano qui
          dentro invecchierebbe al primo campo aggiunto, e direbbe il falso
          proprio nella pagina dove si va per sistemare le cose. */}
      {statoConfig.quanteMancano > 0 && (
        <div className="cosa-manca">
          <strong>Cosa manca per conti attendibili</strong>
          <ul>
            {statoConfig.minimiMancanti.includes('hourlyRate') && (
              <li><b>Paga oraria</b> — senza, non c'è nessun importo.</li>
            )}
            {statoConfig.minimiMancanti.includes('expectedWeeklyHours') && (
              <li><b>Ore settimanali</b> — reggono le ore in più e le giornate di ferie.</li>
            )}
            {statoConfig.contrattoMancante && (
              <li>
                <b>Contratto</b> — decide ore del mese e contributi.
                <em> Senza, conto ~45 € al mese in più del vero.</em>
              </li>
            )}
            {statoConfig.consigliatiMancanti.map((c) => (
              <li key={c.chiave}>
                <b>{c.etichetta}</b> — {c.perche}
              </li>
            ))}
          </ul>
          <p className="cosa-manca-nota">
            Sistemale quando vuoi: i turni già segnati si ricalcolano da soli.
          </p>
        </div>
      )}

      {/* `noValidate` non spegne la validazione: la toglie al browser, che qui
          non può mostrarla (vedi `mostraIlProblema`), e la dà a noi. I vincoli
          sui campi — `required`, `min`, `max` — restano e vengono letti da lì. */}
      <form onSubmit={handleSubmit} className="settings-form" noValidate>

        {/* ══ ESSENZIALI ══════════════════════════════════════════ */}

        {/* Paga oraria attuale */}
        <details className="settings-section" open>
          <summary className="settings-section-title"><Icona nome="soldi" /> Paga oraria</summary>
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

        <OrarioLavoro form={form} set={set} setCheck={setCheck} ccnlPreset={ccnlPreset} weeklyHours={weeklyHours} mensilizzato={mensilizzato} oreMensili={oreMensili} fullTimeWeeklyHours={fullTimeWeeklyHours} settings={settings} />

        <SezioneMaggiorazioni form={form} set={set} setForm={setForm} controllaMagg={controllaMagg} avvisoMagg={avvisoMagg} ccnlPreset={ccnlPreset} weeklyHours={weeklyHours} mensilizzato={mensilizzato} oreMensili={oreMensili} fasciaCcnl={fasciaCcnl} fasciaDiversaDalCcnl={fasciaDiversaDalCcnl} fullTimeWeeklyHours={fullTimeWeeklyHours} haStraordinari={haStraordinari} settings={settings} setSaved={setSaved} />

        <SezioneAssenze form={form} set={set} weeklyHours={weeklyHours} oreAssenzaCalcolate={oreAssenzaCalcolate} settings={settings} />

        <SezioneReddito form={form} set={set} settings={settings} />

        {/* CCNL: contributi minori e divisore orario */}
        <details className="settings-section settings-section--beta">
          <summary className="settings-section-title"><Icona nome="contratto" /> CCNL (beta)</summary>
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

        {/* Turni da un'immagine: letti sul telefono (services/lettore-immagine.js) */}
        <details className="settings-section">
          <summary className="settings-section-title"><Icona nome="fotocamera" /> Turni da un'immagine</summary>
          <p className="settings-section-desc">
            L'immagine del tabellone si legge sul telefono e non viene inviata a nessuno.
            Della tabella si leggono solo le righe col tuo nome.
          </p>
          <label className="form-label" htmlFor="worker-name">Il tuo nome nel tabellone</label>
          <input id="worker-name" className="form-input" value={form.workerName} onChange={set('workerName')} placeholder="come è scritto sul foglio" />
          <p className="form-hint">Nessuna statistica d'uso viene raccolta: non c'è niente da spegnere.</p>
        </details>

        <SezioneBackup datiInMemoria={datiInMemoria} />


        {/* Tredicesima e quattordicesima */}
        <details className="settings-section">
          <summary className="settings-section-title"><Icona nome="regalo" /> Tredicesima e quattordicesima</summary>
          <p className="settings-section-desc">
            {/* Lo spazio esplicito serve: JSX mangia il ritorno a capo fra un
                tag e il testo della riga dopo, e si leggeva «tredicesimaarriva». */}
            Attiva le mensilità aggiuntive previste dal tuo CCNL. La <strong>tredicesima</strong>{' '}
            arriva a dicembre, la <strong>quattordicesima</strong> a giugno; ciascuna vale circa una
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
            <span>Tredicesima (dicembre)</span>
          </label>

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

        {/* ══ AVANZATE — fisco e dettagli ═════════════════════════ */}
        <details className="settings-advanced">
          <summary className="settings-advanced-title"><Icona nome="impostazioni" /> Avanzate: fisco e dettagli</summary>

        <SezioneTfr form={form} set={set} setCheck={setCheck} settings={settings} />

        <SezioneAddizionali form={form} set={set} setCheck={setCheck} settings={settings} />

        <PagheFisse form={form} aggiorna={aggiorna} />
        <VociFisse form={form} aggiorna={aggiorna} set={set} setCheck={setCheck} />
        <SezionePrevidenza form={form} set={set} />
        <TrattenuteFisse form={form} aggiorna={aggiorna} />

        </details>
        {/* ══ fine Avanzate ═══════════════════════════════════════ */}

        <div className="settings-footer">
          <button type="submit" className="btn btn-primary btn--full">
            {saved ? 'Salvato' : 'Salva impostazioni'}
          </button>
          {/* Un'informativa che nessuno incontra non informa nessuno. Sta qui in
              fondo alle impostazioni, che è dove la si cerca, e punta a una
              pagina statica: resta leggibile anche se l'app è rotta.
              `target="_blank"` per non far perdere le modifiche non salvate. */}
          <p className="settings-privacy">
            <a href="/privacy/" target="_blank" rel="noopener">Come vengono trattati i tuoi dati</a>
            {' · '}
            <a href="/termini/" target="_blank" rel="noopener">Termini d&apos;uso</a>
          </p>
        </div>
      </form>
    </div>
  );
}

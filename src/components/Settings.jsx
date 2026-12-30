import { useState, useEffect, useRef } from 'react';
import { parseNum } from '../motore/pay';
import { getContratto } from '../utils/ccnl-elenco';
import { FASCIA_DEFAULT, contributiDiLegge } from '../motore/contributi-legge';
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
import { PagaOraria, SezioneContratto, SezioneMensilita, TurniDaImmagine } from './SezioniContratto';
import { SezioneAssenze, SezioneReddito, SezioneTfr, SezioneAddizionali } from './SezioniFisco';
import { DaQuando, orePerModulo, oreDaModulo } from './OreNelTempo';
import { cambiaOre } from '../utils/ore-nel-tempo';
import Icona from './Icona';
import PermessiRol from './PermessiRol';
import useOggi from '../hooks/useOggi';

// Mostra un numero salvato come stringa con la virgola (vuoto se 0/assente).
const toInput = (n) => (n === '' || n == null || !Number(n) ? '' : String(Number(n)).replace('.', ','));

// Mese di riferimento del montante, 'YYYY-MM' per <input type="month">, in ora LOCALE
// (`toISOString()` è UTC e il 1° del mese restituiva il mese prima).
const currentMonthValue = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

export default function Settings({ settings, onSave, datiInMemoria = null, onCorreggiTurni }) { // datiInMemoria: vedi `datiDelBackup`
  const [form, setForm] = useState({
    hourlyRate: toInput(settings.hourlyRate),
    expectedWeeklyHours: settings.expectedWeeklyHours ?? 40,
    fullTimeWeeklyHours: settings.fullTimeWeeklyHours ?? 40,
    scattoOrari: settings.scattoOrari ? String(settings.scattoOrari) : '',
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
    meseTredicesima: Number(settings.meseTredicesima) === 10 ? '10' : '11',
    hasQuattordicesima: !!settings.hasQuattordicesima,
    hireDate: settings.hireDate || '',
    contractEndDate: settings.contractEndDate || '',
    tempoDeterminato: !!settings.tempoDeterminato,
    previousWeeklyHours: orePerModulo(settings.previousWeeklyHours),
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
  const [cambioOre, setCambioOre] = useState(/** @type {null | { prima: number, dopo: number, fino: string }} */ (null));
  // «Da sempre»: la riga appena aggiunta si toglie, dal modulo e dai dati salvati.
  const oreDaSempre = () => {
    const righe = form.previousWeeklyHours.filter((r) => r.until !== cambioOre.fino);
    const tolto = { ...JSON.parse(ultimoSalvato.current), previousWeeklyHours: righe };
    onSave({ previousWeeklyHours: oreDaModulo(righe) });
    ultimoSalvato.current = JSON.stringify(tolto);
    setForm((f) => ({ ...f, previousWeeklyHours: righe }));
    setCambioOre(null);
  };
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

    // Ore settimanali cambiate: i mesi chiusi restano con le ore di prima, e lo si chiede DOPO
    // aver salvato (utils/ore-nel-tempo.js).
    const ore = parseNum(form.expectedWeeklyHours);
    const turniSegnati = Object.values(datiInMemoria?.turni || {});
    const { storia, chiedere } = form.onCall
      ? { storia: oreDaModulo(form.previousWeeklyHours), chiedere: null }
      : cambiaOre({ prima: Number(settings.expectedWeeklyHours) || 0, dopo: ore, storia: oreDaModulo(form.previousWeeklyHours), turni: turniSegnati, oggi, id: genId() });
    setCambioOre(chiedere ? { prima: Number(settings.expectedWeeklyHours), dopo: ore, fino: chiedere } : null);
    const salvato = { ...form, previousWeeklyHours: orePerModulo(storia) };
    setForm(salvato);

    onSave({
      previousWeeklyHours: storia,
      contractEndDate: form.contractEndDate,
      tempoDeterminato: !!form.contractEndDate && form.tempoDeterminato,
      hourlyRate: parseNum(form.hourlyRate),
      expectedWeeklyHours: parseNum(form.expectedWeeklyHours),
      fullTimeWeeklyHours: parseNum(form.fullTimeWeeklyHours),
      scattoOrari: form.scattoOrari ? Number(form.scattoOrari) : '',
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
      meseTredicesima: Number(form.meseTredicesima) === 10 ? 10 : 11,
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
    ultimoSalvato.current = JSON.stringify(salvato);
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

  // Permessi: si salvano subito (non col form), come nel riepilogo. Se la finestra chiede la
  // data di assunzione, va anche nel form: al «Salva» il campo vuoto la cancellerebbe.
  const oggi = useOggi();
  const salvaPermessi = (patch) => { onSave(patch); if (patch.hireDate) setForm((f) => ({ ...f, hireDate: patch.hireDate })); };
  const permessi = <PermessiRol dove="impostazioni" settings={settings} turni={Object.values(datiInMemoria?.turni || {})} oggi={oggi} onUpdateSettings={salvaPermessi} />;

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

        {/* Tre gruppi (snellimento, novembre 2026): il contratto, le tasse, i
            tuoi dati. Ogni sezione chiusa mostra il suo valore. */}
        <h2 className="settings-gruppo">Il tuo contratto</h2>
        <PagaOraria form={form} set={set} setCheck={setCheck} hourlyRate={hourlyRate} weeklyHours={weeklyHours} weeklyPay={weeklyPay} monthlyPay={monthlyPay} ccnlPreset={ccnlPreset} />

        <OrarioLavoro form={form} set={set} setCheck={setCheck} ccnlPreset={ccnlPreset} weeklyHours={weeklyHours} mensilizzato={mensilizzato} oreMensili={oreMensili} fullTimeWeeklyHours={fullTimeWeeklyHours} settings={settings} turni={Object.values(datiInMemoria?.turni || {})} onCorreggiTurni={onCorreggiTurni} onOrePrecedenti={(righe) => { setForm((f) => ({ ...f, previousWeeklyHours: righe })); setSaved(false); }} />
        <SezioneContratto form={form} set={set} setCheck={setCheck} setForm={setForm} setSaved={setSaved} ccnlPreset={ccnlPreset} contributiLegge={contributiLegge} fmtPct={fmtPct} />
        <SezioneMaggiorazioni form={form} set={set} setForm={setForm} controllaMagg={controllaMagg} avvisoMagg={avvisoMagg} ccnlPreset={ccnlPreset} weeklyHours={weeklyHours} mensilizzato={mensilizzato} oreMensili={oreMensili} fasciaCcnl={fasciaCcnl} fasciaDiversaDalCcnl={fasciaDiversaDalCcnl} fullTimeWeeklyHours={fullTimeWeeklyHours} haStraordinari={haStraordinari} settings={settings} setSaved={setSaved} />
        <SezioneMensilita form={form} set={set} setCheck={setCheck} />
        <SezioneAssenze form={form} set={set} weeklyHours={weeklyHours} oreAssenzaCalcolate={oreAssenzaCalcolate} settings={settings} permessi={permessi} />

        <h2 className="settings-gruppo">Tasse e tratt. integrativo</h2>
        <SezioneReddito form={form} set={set} settings={settings} />
        <details className="settings-advanced">
          <summary className="settings-advanced-title"><Icona nome="impostazioni" /> Avanzate</summary>

        <SezioneTfr form={form} set={set} setCheck={setCheck} settings={settings} />

        <SezioneAddizionali form={form} set={set} setCheck={setCheck} settings={settings} />

        <PagheFisse form={form} aggiorna={aggiorna} />
        <VociFisse form={form} aggiorna={aggiorna} set={set} setCheck={setCheck} />
        <SezionePrevidenza form={form} set={set} />
        <TrattenuteFisse form={form} aggiorna={aggiorna} />

        </details>

        <h2 className="settings-gruppo">I tuoi dati</h2>
        <SezioneBackup datiInMemoria={datiInMemoria} />
        <TurniDaImmagine form={form} set={set} />

        <div className="settings-footer">
          <DaQuando cambio={cambioOre} onDaSempre={oreDaSempre} onVaBene={() => setCambioOre(null)} />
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

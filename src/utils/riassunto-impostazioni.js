// Il valore che ogni sezione di Impostazioni mostra da CHIUSA (novembre 2026,
// snellimento): «Paga oraria · 9,42 €/h». Prima le sezioni erano dieci righe
// uguali, e per sapere che paga oraria avevi messo dovevi aprirle. Qui non si
// chiede niente di nuovo e non si conta niente: si rilegge il form così com'è.
// Una stringa vuota vuol dire «niente da dire»: la riga resta col solo titolo.

const num = (v) => {
  const n = Number(String(v ?? '').replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
};
const it = (n) => String(Math.round(n * 100) / 100).replace('.', ',');
const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];

export function riassuntoPaga(form) {
  const paga = num(form.hourlyRate);
  return paga > 0 ? `${it(paga)} €/h` : 'da inserire';
}

export function riassuntoOrario(form) {
  if (form.onCall) return 'a chiamata';
  const ore = num(form.expectedWeeklyHours);
  return ore > 0 ? `${it(ore)} h a settimana` : 'da inserire';
}

/** `nome` è il nome del contratto scelto (dall'elenco CNEL), vuoto se non c'è. */
export function riassuntoContratto(form, nome = '') {
  if (!form.ccnl) return 'da scegliere';
  const corto = String(nome).split(/[/(–-]/)[0].trim();
  return corto.length > 22 ? `${corto.slice(0, 21)}…` : corto;
}

export function riassuntoMaggiorazioni(form) {
  const voci = [
    ['dom.', form.sundaySurchargePct], ['suppl.', form.overtimeSurchargePct],
    ['fest.', form.holidaySurchargePct], ['nott.', form.nightSurchargePct],
  ].filter(([, v]) => num(v) > 0).map(([n, v]) => `${n} ${it(num(v))}%`);
  if (!voci.length) return 'nessuna';
  return voci.length > 1 ? `${voci[0]} +${voci.length - 1}` : voci[0];
}

export function riassuntoMensilita(form) {
  if (form.hasTredicesima && form.hasQuattordicesima) return '13ª e 14ª';
  if (form.hasTredicesima) return 'solo 13ª';
  if (form.hasQuattordicesima) return 'solo 14ª';
  return 'nessuna';
}

export function riassuntoReddito(form) {
  const lordo = num(form.priorTaxableIncome);
  if (!(lordo > 0)) return '';
  const mese = Number(String(form.priorIncomeMonth || '').slice(5, 7));
  const cifra = Math.round(lordo).toLocaleString('it-IT');
  return mese ? `${cifra} € a ${MESI[mese - 1]}` : `${cifra} €`;
}

export function riassuntoNome(form) {
  return String(form.workerName || '').trim();
}

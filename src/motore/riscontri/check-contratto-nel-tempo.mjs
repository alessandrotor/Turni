// Il contratto cambia nel tempo: le ore di prima e la data di fine.
//
//   node src/motore/riscontri/check-contratto-nel-tempo.mjs
//
// PERCHÉ ESISTE (dicembre 2026): il motore conosceva solo il contratto di oggi.
// Passare da 24 a 30 ore cambiava il lordo dei mesi già chiusi, e uno stagionale di
// settembre si vedeva prevedere la paga fino a dicembre (12.146 € invece di ~7.400).
//
// Dalla NORMA, non da una busta: 13ª e 14ª maturano un dodicesimo al mese sulle ore di
// quel mese, e chi finisce prima prende i ratei maturati con l'ultima busta.
import { computePayByShift, calcTotalPay, payMapPerSoglia } from '../pay.js';
import { computeAnnualGrossFromShifts, projectAnnualIncome, lordoDelMese, monthlyBaseGross } from '../net.js';
import { stimaConguaglio, mesiDellAnno } from '../conguaglio.js';
import { detrazioneMesePerMese } from '../mese-per-mese.js';
import { mensilitaPagate, extraMonthAccrual } from '../contratto-nel-tempo.js';
import { maturatoPermessi } from '../permessi.js';
import { oreAncora } from '../scalino-ore.js';
import { formatDate } from '../date.js';

let falliti = 0;
const esito = (ok, e, d = '') => { if (!ok) falliti += 1; console.log(`  ${ok ? 'ok  ' : 'FALLITO'} ${e}${d ? `  — ${d}` : ''}`); };
const circa = (a, b, t = 0.01) => Math.abs(a - b) <= t;
const eur = (n) => n.toFixed(2);

const S = {
  hourlyRate: 9.2, expectedWeeklyHours: 24, fullTimeWeeklyHours: 40, overtimeSurchargePct: 30, sundaySurchargePct: 10,
  holidaySurchargePct: 20, ccnl: 'turismo', periodoConteggio: 'calendario', hasTredicesima: true, hasQuattordicesima: true,
};
const segna = (da, a, giorni, startTime, endTime) => {
  const t = [];
  for (let d = new Date(da); d <= a; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) {
    if (giorni.includes(d.getDay())) t.push({ id: formatDate(d), date: formatDate(d), startTime, endTime });
  }
  return t;
};
const anno = (turni, s, oggi) => {
  const map = payMapPerSoglia(turni, s, { oggi });
  const a = computeAnnualGrossFromShifts(2026, turni, s, map, oggi);
  return { map, a, p: projectAnnualIncome(a.total, a.extras, s, 2026, { oggi, coperto: a.coperto }) };
};

console.log('\nLe ore cambiano: 24 fino a settembre, 30 da ottobre\n');
{
  const turni = segna(new Date(2026, 7, 3), new Date(2026, 10, 30), [1, 3, 5, 6], '10:00', '17:00');
  const cambiato = { ...S, expectedWeeklyHours: 30, previousWeeklyHours: [{ until: '2026-09-30', hours: 24 }] };
  const mese = (m, s) => calcTotalPay(turni.filter((t) => t.date.startsWith(m)), s, turni, computePayByShift(turni, s));
  esito(mese('2026-08', cambiato).total === mese('2026-08', S).total, 'agosto non si muove di un centesimo');
  esito(mese('2026-09', cambiato).total === mese('2026-09', S).total, 'settembre nemmeno', eur(mese('2026-09', S).total));
  const tutte30 = { ...S, expectedWeeklyHours: 30 };
  esito(mese('2026-11', cambiato).total === mese('2026-11', tutte30).total, 'novembre conta le 30 ore', eur(mese('2026-11', tutte30).total));
  esito(mese('2026-09', tutte30).total !== mese('2026-09', S).total, 'senza storia settembre cambierebbe', 'era il difetto');
  const [t13] = mensilitaPagate(2026, 11, cambiato);
  const atteso = 9.2 * 4.3 * (24 * 9 + 30 * 3) / 12;
  esito(circa(t13.importo, atteso), '13ª: nove dodicesimi a 24 ore e tre a 30', `${eur(t13.importo)} €`);
  esito(circa(mensilitaPagate(2026, 5, cambiato)[0].importo, monthlyBaseGross(S)), 'la 14ª di giugno resta sulle 24');
  const m = detrazioneMesePerMese({ anno: 2026, allShifts: [], settings: cambiato, oggi: new Date(2026, 11, 20) });
  esito(circa(m[8].lordo, 9.2 * 103.2) && circa(m[9].lordo, 9.2 * 129), 'mese per mese: la paga da contratto è quella di allora');
  esito(maturatoPermessi(2026, 9, cambiato) === maturatoPermessi(2026, 9, S)
    && maturatoPermessi(2026, 12, cambiato) > maturatoPermessi(2026, 12, S), 'permessi: maturano sulle ore di ogni mese');
}

console.log('\nUno stagionale: 1 giugno – 30 settembre, tempo pieno\n');
{
  const st = { ...S, expectedWeeklyHours: 40, hireDate: '2026-06-01', contractEndDate: '2026-09-30' };
  const turni = segna(new Date(2026, 5, 1), new Date(2026, 8, 30), [1, 2, 3, 4, 5], '10:00', '18:00');
  const ott = new Date(2026, 9, 20);
  const paga = calcTotalPay(turni, st, turni, computePayByShift(turni, st)).total;
  const mens = monthlyBaseGross(st);
  // 14ª: 1/12 a giugno (giugno) e 3/12 a fine contratto; 13ª: 4/12 a fine contratto.
  const { p } = anno(turni, st, ott);
  esito(circa(p.value, paga + mens * 8 / 12), 'a contratto finito l\'anno è quello lavorato, coi ratei', `${eur(p.value)} €`);
  const aperto = anno(turni, { ...st, contractEndDate: '' }, ott).p.value;
  esito(aperto > p.value + 3000, 'senza la data la previsione arrivava a dicembre', `${eur(aperto)} €`);
  const sett = lordoDelMese(0, 2026, 8, st);
  esito(circa(sett.extraMese, mens * 7 / 12), 'l\'ultima busta porta 4/12 di 13ª e 3/12 di 14ª');
  esito(lordoDelMese(0, 2026, 11, st).extraMese === 0, 'a dicembre nessuna 13ª');
  esito(extraMonthAccrual('tredicesima', 2026, { ...st, contractEndDate: '2026-09-10' }) === 3 / 12, 'un mese con meno di 15 giorni non matura');
  const ago = anno(turni.filter((t) => t.date < '2026-08-16'), st, new Date(2026, 7, 15)).p;
  esito(circa(ago.value, p.value, mens * 0.5), 'a metà agosto prevede lo stesso ordine di grandezza', `${eur(ago.value)} €`);
  esito(circa(ago.voci.reduce((t, v) => t + v.valore, 0), ago.value), 'le voci sommano alla previsione');
  const { map } = anno(turni, st, ott);
  const { mesi } = mesiDellAnno({ anno: 2026, allShifts: turni, settings: st, payMap: map, oggi: ott, totaleAnno: p.value });
  esito(mesi.filter((x) => x.lordo > 0).length === 4 && mesi.reduce((t, x) => t + x.giorni, 0) === 122, 'quattro buste, 122 giorni di detrazione');
  esito(circa(mesi.reduce((t, x) => t + x.lordo, 0), p.value), 'il conguaglio conta lo stesso anno della previsione');
  const c = stimaConguaglio({ anno: 2026, allShifts: turni, settings: st, payMap: map, oggi: ott, proiezioneAnnua: p.value });
  esito(c.busteAnno === 4 && Number.isFinite(c.min), 'il conguaglio si stima su quattro buste');
  const voci = { ...st, fixedMonthlyItems: [{ amount: 50 }] };
  esito(circa(anno(turni, voci, ott).p.value - p.value, 50 * 9), 'le voci fisse si fermano a settembre');
  esito(anno([], { ...st, hireDate: '2025-06-01', contractEndDate: '2025-09-30' }, ott).p.value === 0, 'finito l\'anno prima: quest\'anno zero');
}

console.log('\nLa fine a metà mese, e chi non ha niente da dire\n');
{
  const meta = { ...S, contractEndDate: '2026-12-15' };
  const mens = monthlyBaseGross(S);
  const p = anno([], meta, new Date(2026, 11, 1)).p;
  const dic = lordoDelMese(0, 2026, 11, meta).extraMese;
  esito(circa(dic, mens * 18 / 12), 'al 15 dicembre: 13ª intera e sei dodicesimi della 14ª dopo');
  esito(p.value > 0 && circa(p.voci.find((v) => /resto|restano/.test(v.label)).valore, mens * 15 / 31), 'dicembre vale 15 giorni su 31');
  esito(oreAncora([], { ...S, contractEndDate: '2026-12-13' }, new Date(2026, 11, 8), 0).ore === 24, '«ancora ~N ore» si ferma alla fine del contratto');
  const lontano = { ...S, contractEndDate: '2027-06-30' };
  esito(circa(anno([], lontano, new Date(2026, 9, 1)).p.value, anno([], S, new Date(2026, 9, 1)).p.value), 'una fine l\'anno dopo non sposta quest\'anno');
}

console.log(falliti ? `\n${falliti} FALLITI\n` : '\nTutto torna.\n');
process.exit(falliti ? 1 : 0);

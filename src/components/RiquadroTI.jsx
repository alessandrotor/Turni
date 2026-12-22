// Il riquadro del trattamento integrativo, sotto il calendario. Novembre 2026: aveva una
// decina di cifre a vista (margine in euro e in ore, già preso, soglia lorda, 15.000,
// finora, a dicembre, di nuovo la soglia, la forchetta del conguaglio, il premio) e «si fa
// confusione». Ora, scelto sui mockup con chi mantiene il progetto:
//  1) una risposta in grande con la sua piastrella (di solito: quante ore restano);
//  2) la barra, con «oggi», «a dicembre» e «soglia» a parole: il disegno dice dove sei;
//  3) le altre risposte su righe, ognuna con la sua piastrella e un numero solo, dello
//     stesso colore della zona della barra di cui parla (rosso oltre la soglia);
//  4) il resto (soglia in euro, cifre della barra, simulazione del premio) in «Dettagli».
// Qui non si calcola niente: ogni cifra arriva dal calendario, che la prende dal motore.

import { formatCurrency } from '../motore/pay';
import { euroCella, scriviForchetta, saldoConSegno } from '../utils/formato';
import { BONUS_STATUS, margineInOre } from '../motore/bonus';
import { CAUSA, POSIZIONE, sullaLinea } from '../motore/restituzione';
import { righeDiDicembre } from '../motore/conguaglio';
import { patchTiSospeso } from '../motore/net';
import { useEffect, useState } from 'react';
import Icona from './Icona';
import FondoPensione from './FondoPensione';
import { ENABLE_FONDO_PENSIONE } from '../config/features';
import Bilancia from './Bilancia';
import ScalinoOre from './ScalinoOre';
import useOggi from '../hooks/useOggi';
import { confrontaStima, KEY_STIMA } from '../utils/salto-stima';

// Il conguaglio in parole: perché a dicembre c'è una cifra in più o in meno.
const SOTTO_CONGUAGLIO = {
  credito: 'a dicembre: le tasse trattenute in più durante l\'anno',
  debito: 'a dicembre: le tasse trattenute in meno durante l\'anno',
  incerta: 'a dicembre si rifanno i conti sull\'anno: a credito o a debito',
};

const VERDE = '#059669', ARANCIO = '#d97706', ROSSO = '#dc2626', GRIGIO = '#64748b';

// La risposta principale, in grande, con la sua piastrella.
function Grande({ icona, colore, children, sotto = null }) {
  return (
    <div style={{ display: 'flex', gap: '.6rem', alignItems: 'center', margin: '.4rem 0 .2rem' }}>
      <span style={{ fontSize: '1.45rem', lineHeight: 1 }}><Icona nome={icona} piastrella colore={colore} /></span>
      <div>
        <div style={{ fontSize: '1.45rem', fontWeight: 800, lineHeight: 1.15 }}>{children}</div>
        {sotto && <div className="bonus-strip-note" style={{ margin: 0 }}>{sotto}</div>}
      </div>
    </div>
  );
}

// Una riga: piastrella, cosa è (e quando), un numero solo a destra.
function Riga({ icona, colore, titolo, sotto, valore, onClick = null }) {
  const contenuto = (
    <>
      <span style={{ fontSize: '1.3rem', lineHeight: 1 }}><Icona nome={icona} piastrella colore={colore} /></span>
      <span style={{ flex: 1, textAlign: 'left' }}>{titolo}<small style={{ display: 'block', color: 'var(--c-text-2)', fontSize: '.78rem' }}>{sotto}</small></span>
      <strong style={{ color: colore, fontSize: '1.05rem', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{valore}{onClick ? ' ›' : ''}</strong>
    </>
  );
  /** @type {import('react').CSSProperties} */
  const stile = { display: 'flex', gap: '.6rem', alignItems: 'center', width: '100%', padding: '.55rem 0', borderTop: '1px solid var(--c-border)', background: 'none', border: 'none', borderTopStyle: 'solid', borderTopWidth: 1, borderTopColor: 'var(--c-border)', font: 'inherit', color: 'inherit' };
  return onClick
    ? <button type="button" onClick={onClick} style={{ ...stile, cursor: 'pointer' }}>{contenuto}</button>
    : <div style={stile}>{contenuto}</div>;
}

// Oltre la soglia, la busta di dicembre ha DUE righe: il tratt. integrativo
// ripreso e le tasse rese (la detrazione sale). «Niente da restituire» diceva
// il saldo e taceva la trattenuta, che poi in busta c'è (novembre 2026). Due
// tasselli lunghi quanto valgono, una freccia che esce e una che entra, e il
// saldo accanto: le cifre sono le voci del conguaglio (`stimaConguaglio`).
function Dicembre({ ripreso, reso, saldo, colore, onApri, stima, onCopia, perche, rate,
  titolo = 'A dicembre, di questo passo', nomeMeno = 'tratt. int.', nomePiu = 'tasse', nota = null }) {
  const tassello = (v, sfondo, raggio, allinea) => ({ flex: Math.max(1, v), minWidth: 0, background: sfondo, borderRadius: raggio,
    padding: '.35rem .5rem', color: '#fff', textAlign: allinea, lineHeight: 1.15 });
  const nome = { display: 'flex', alignItems: 'center', gap: '.25rem', fontSize: '.7rem', opacity: .92, whiteSpace: 'nowrap' };
  return (
    <div style={{ borderTop: '1px solid var(--c-border)', paddingTop: '.55rem', marginTop: '.2rem' }}>
      <div style={{ fontSize: '.75rem', fontWeight: 800, letterSpacing: '.04em', textTransform: 'uppercase', color: GRIGIO, marginBottom: '.35rem' }}>{titolo}</div>
      <div style={{ display: 'flex', alignItems: 'center', gap: '.45rem' }}>
        <div style={{ flex: 1, display: 'flex', gap: 3, minWidth: 0 }}>
          <div style={tassello(ripreso, `linear-gradient(180deg, #ef4444, ${ROSSO})`, '12px 4px 4px 12px', 'left')}>
            <span style={nome}><Icona nome="carica" colore="#fff" /> {nomeMeno}</span>
            <strong style={{ fontSize: '1rem' }}>−{euroCella(ripreso)}</strong>
          </div>
          <div style={tassello(reso, `linear-gradient(180deg, #10b981, ${VERDE})`, '4px 12px 12px 4px', 'right')}>
            <span style={{ ...nome, justifyContent: 'flex-end' }}>{nomePiu} <Icona nome="dicembre" colore="#fff" /></span>
            <strong style={{ fontSize: '1rem' }}>+{euroCella(reso)}</strong>
          </div>
        </div>
        <span style={{ color: GRIGIO, fontWeight: 800 }}>=</span>
        <button type="button" onClick={onApri} style={{ font: 'inherit', fontWeight: 800, whiteSpace: 'nowrap', cursor: 'pointer',
          color: colore, background: `${colore}14`, border: `1.5px solid ${colore}`, borderRadius: 999, padding: '.3rem .7rem' }}>
          {saldo} ›
        </button>
      </div>
      <p className="bonus-strip-note" style={{ margin: '.4rem 0 0' }}>
        {rate ? 'Il tratt. integrativo si può rendere a rate. ' : ''}
        {stima && <>È una stima: <button type="button" className="linklike" onClick={onCopia}>copia dalle buste quello che hai preso</button>. </>}
        {nota}
        {perche}
      </p>
    </div>
  );
}

// Un'impronta corta di un oggetto: basta a dire «è cambiato», non a ricostruirlo.
const impronta = (v) => {
  const t = JSON.stringify(v ?? null);
  let h = 0;
  for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0;
  return `${t.length}:${h}`;
};

// La stima di dicembre che salta senza turni nuovi (utils/salto-stima.js): si
// ricorda l'ultima, per l'anno in corso, e si confronta. Lo storage può mancare:
// allora l'avviso semplicemente non c'è.
function useSaltoStima(anno, valore, maturato, settings) {
  const oggi = useOggi();
  const [salto, setSalto] = useState(null);
  const turni = String(Math.round((Number(maturato) || 0) * 100));
  const imp = impronta(settings);
  useEffect(() => {
    if (anno !== oggi.getFullYear() || !(valore > 0)) { setSalto(null); return; }
    let tutto = {};
    try { tutto = JSON.parse(localStorage.getItem(KEY_STIMA) || '{}') || {}; } catch { /* niente memoria */ }
    const prima = tutto[anno] || {};
    const r = confrontaStima({ precedente: prima.fotografia, salto: prima.salto, valore: Math.round(valore), turni, impostazioni: imp, oggi });
    try { localStorage.setItem(KEY_STIMA, JSON.stringify({ [anno]: r })); } catch { /* vale per questa volta */ }
    setSalto(r.salto);
  }, [anno, valore, turni, imp, oggi]);
  return salto;
}

// L'avviso: di quanto, da quando, e perché a un tocco.
function AvvisoSalto({ salto }) {
  const [aperto, setAperto] = useState(false);
  const su = salto.a > salto.da;
  return (
    <div style={{ display: 'flex', gap: '.55rem', alignItems: 'flex-start', background: '#eff6ff', border: '1px solid #bfdbfe',
      borderRadius: 10, padding: '.55rem .65rem', margin: '.5rem 0 .2rem', fontSize: '.85rem', lineHeight: 1.4 }}>
      <Icona nome="crescita" colore="#2563eb" style={{ transform: su ? 'none' : 'scaleY(-1)', marginTop: '.1em' }} />
      <span>
        La stima di dicembre è <strong style={{ color: '#1d4ed8' }}>{su ? 'salita' : 'scesa'} di ~{euroCella(Math.abs(salto.a - salto.da))}</strong>
        {' '}senza turni nuovi{salto.causa === 'impostazioni' ? ': hai cambiato le impostazioni.' : '.'}{' '}
        {!aperto && <button type="button" className="linklike" onClick={() => setAperto(true)}>Cosa è cambiato?</button>}
        {aperto && (
          <span style={{ display: 'block', marginTop: '.3rem', color: 'var(--c-text-2)' }}>
            Era ~{euroCella(salto.da)}, ora ~{euroCella(salto.a)}.{' '}
            {salto.causa === 'impostazioni'
              ? 'Un dato delle impostazioni (paga, ore, montante, modo di stimare…) sposta la previsione dell\'anno.'
              : 'Turni e impostazioni sono gli stessi: è cambiato il modo in cui l\'app conta, con un aggiornamento o col passare dei giorni (la stima «dal maturato» si muove da sola).'}
          </span>
        )}
      </span>
    </div>
  );
}

const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];

export default function RiquadroTI({ anno = null,
  bonus, rischio, posizione, costo, mancaPareggio, scalino, tiFinora, annualGross,
  settings, onUpdateSettings, onPerche, avvisoMontante,
  conguaglio, forchettaScritta, onApriConguaglio, sullAnno = null,
  puoSimulareBonus, simulaBonus, setSimulaBonus, monthlyBonusAmount,
  proiezioneBonusOgniMese, differenzaBonus, esitoSimulazione, conguaglioSimulato,
}) {
  const perche = <button type="button" className="linklike" onClick={onPerche}>perché?</button>;
  // La bilancia è una riga con la sua cifra; si apre toccandola (snellimento, 30/11/2026).
  const [bilanciaAperta, setBilanciaAperta] = useState(false);
  const salto = useSaltoStima(anno, bonus.income, annualGross, settings);
  // Le due righe della busta di dicembre, dal motore (`righeDiDicembre`).
  const righe = righeDiDicembre(conguaglio?.centrale);
  const fineQuestAnno = anno != null && String(settings?.contractEndDate || '').slice(0, 4) === String(anno);
  const dicembre = posizione === POSIZIONE.OLTRE && rischio.causa !== CAUSA.RINUNCIATO && righe != null;
  // Il bonus preso si può copiare dalle buste solo per i mesi del montante.
  const daCopiare = conguaglio && conguaglio.tiMontanteNoto == null && conguaglio.meseMontante >= 0;
  const tetto = bonus.thresholdFullGross;
  const sospeso = rischio.causa === CAUSA.RINUNCIATO;
  const vicino = bonus.status === BONUS_STATUS.PIENO && bonus.nearThreshold;
  // A pochi euro dalla soglia la stima non sa da che parte si finisce: lo si dice,
  // invece di un verdetto «sopra» o «sotto» (10/12/2026). → check-sulla-linea.mjs
  const linea = !sospeso && posizione !== POSIZIONE.OLTRE && sullaLinea(bonus.income, settings, costo);
  const quanto = (euro, ore) => (ore !== null && ore !== undefined ? `~${ore} ore` : euroCella(euro));

  // 1) LO STATO: un titolo breve e la risposta in grande. I tre casi non sono tre intensità
  // dello stesso allarme (vedi `costoSoglia`); la cassa che torna indietro si dice come cassa.
  let titolo, tono, grande = null;
  if (sospeso) {
    titolo = 'sospeso'; tono = GRIGIO;
    grande = (
      <p className="ti-stato">
        Segnato come sospeso: a dicembre nessuna trattenuta.{' '}
        <button type="button" className="linklike" onClick={() => onUpdateSettings(patchTiSospeso(false))}>Annulla</button>
      </p>
    );
  } else if (posizione === POSIZIONE.OLTRE) {
    titolo = rischio.daRestituire > 0 ? 'oltre la soglia, di questo passo' : 'oltre la soglia'; tono = rischio.daRestituire > 0 ? ARANCIO : VERDE;
    if (dicembre) grande = null;
    else if (rischio.daRestituire > 0) {
      grande = (
        <Grande icona="restituisci" colore={ARANCIO}
          sotto={<>te ne tornano quasi altrettanti in tasse{rischio.rateizzabile ? '. A rate' : ''}. È una stima: {perche}</>}>
          trattenuta di {euroCella(rischio.daRestituire)} a dicembre
        </Grande>
      );
    } else {
      // «Niente» solo se davvero non l'hai mai avuto: la stima dei mesi del montante
      // può sbagliare, e la busta di luglio 2026 lo aveva.
      grande = (
        <p className="ti-stato">
          Nessuna trattenuta a dicembre{daCopiare ? <>, se nelle buste non l'hai mai avuto.{' '}
            <button type="button" className="linklike" onClick={onApriConguaglio}>L'hai avuto?</button></> : '.'}
        </p>
      );
    }
  } else if (posizione === POSIZIONE.DENTRO) {
    titolo = linea ? 'sei sulla linea' : 'appena sopra la soglia'; tono = ARANCIO;
    grande = (
      <Grande icona="orologio" colore={ARANCIO} sotto={<>per tornare in pari. {perche}</>}>
        ancora {quanto(mancaPareggio, null)}
      </Grande>
    );
  } else if (bonus.status === BONUS_STATUS.PIENO) {
    titolo = linea ? 'sei sulla linea' : vicino ? 'sei vicino alla soglia' : 'resti sotto la soglia'; tono = (linea || vicino) ? ARANCIO : VERDE;
    grande = bonus.marginToFull > 0 && (
      <Grande icona="orologio" colore={tono} sotto={<>prima della soglia, in tutto l'anno. {perche}</>}>
        ancora {quanto(bonus.marginToFull, bonus.oreResidue)}
      </Grande>
    );
  } else {
    titolo = 'non spetta'; tono = GRIGIO;
    grande = <p className="ti-stato">Oltre i 28.000 € di reddito il tratt. integrativo non spetta.</p>;
  }

  // 2) LA BARRA, in LORDO: la soglia è di reddito, la barra la mostra nel lordo che
  // corrisponde (`tetto`). Le etichette a parole; le cifre stanno nei Dettagli.
  const scala = Math.max(tetto * 1.15, bonus.income, annualGross);
  const pct = (v) => `${Math.min(100, Math.max(0, (v / scala) * 100))}%`;
  const classe = posizione === POSIZIONE.OLTRE ? 'oltre' : (posizione === POSIZIONE.DENTRO || vicino) ? 'vicino' : 'sotto';
  const zonaRossa = `repeating-linear-gradient(45deg, #fee2e2 0 4px, #fca5a5 4px 7px)`;

  // 3) LE ALTRE RISPOSTE, una riga ciascuna.
  // Il costo del superarla si mostra a chi ci è vicino: a 300 ore di distanza è un allarme fuori luogo.
  const daRestituire = posizione === POSIZIONE.DENTRO ? rischio.daRestituire : (vicino ? tiFinora : 0);
  const bilancia = !sospeso && (vicino || posizione === POSIZIONE.DENTRO) && costo?.perditaMax > 0 && costo.voci?.bonus < 0;
  // Vicino alla soglia o dentro la buca, la risposta sono le ORE: quante ne stanno sotto
  // e quante per uscirne, col disegno (dicembre 2026). Prende il posto di risposta e barra.
  const inOre = bilancia && scalino != null;
  const cong = conguaglio && {
    titolo: conguaglio.direzione === 'credito' ? 'Ti ridanno' : conguaglio.direzione === 'debito' ? 'Ti riprendono' : 'Conguaglio',
    colore: conguaglio.direzione === 'credito' ? VERDE : conguaglio.direzione === 'debito' ? ROSSO : GRIGIO,
    // «da 40 € a credito a 50 € a debito» non sta in una riga: quando può andare in
    // tutti e due i sensi, la stessa forchetta coi segni (+40 / −50 €).
    valore: conguaglio.direzione === 'incerta' ? saldoConSegno(conguaglio) : forchettaScritta.replace(/^ti (ridanno|riprendono) /, ''),
  };

  return (
    <div className="bonus-strip">
      <div className="bonus-strip-head">
        <span className="bonus-strip-title" style={{ color: tono }}>
          <Icona nome={tono === VERDE ? 'ok' : 'avviso'} colore={tono} /> Tratt. integrativo: {titolo}
        </span>
      </div>

      {fineQuestAnno && (
        <p className="bonus-strip-note" style={{ margin: '.3rem 0' }}>
          Contratto fino al {settings.contractEndDate.split('-').reverse().map(Number).join('/')}: la previsione si ferma lì, e il
          conguaglio arriva con l'ultima busta, non a dicembre.
        </p>
      )}
      {linea && (
        <p className="bonus-strip-note" style={{ margin: '.3rem 0' }}>
          La stima è a pochi euro dalla soglia, meno di quanto può spostare una busta: da che parte
          finisci lo dirà quella di dicembre. Le ore entro le {settings?.expectedWeeklyHours || 24} della
          settimana non cambiano niente; ogni ora oltre ti porta più su.
        </p>
      )}
      {inOre ? <ScalinoOre scalino={scalino} perche={perche} /> : grande}

      {tetto > 0 && !sospeso && !inOre && (
        <div className={`ti-barra ti-barra--${classe}`} role="img"
          aria-label={`Guadagnato finora ${euroCella(annualGross)}, previsto a dicembre ${euroCella(bonus.income)}, soglia ${euroCella(tetto)} lordi`}>
          <div className="ti-barra-binario">
            <span style={{ position: 'absolute', top: 0, bottom: 0, left: pct(tetto), right: 0, background: zonaRossa }} />
            <span className="ti-barra-previsto" style={{ width: pct(Math.max(bonus.income, annualGross)) }} />
            <span className="ti-barra-maturato" style={{ width: pct(annualGross) }} />
            <span className="ti-barra-soglia" style={{ left: pct(tetto) }} />
            {/* Da dove a dove è saltata la stima (vedi AvvisoSalto). */}
            {salto && (
              <span style={{ position: 'absolute', top: 0, bottom: 0, left: pct(Math.min(salto.da, salto.a)),
                width: `calc(${pct(Math.max(salto.da, salto.a))} - ${pct(Math.min(salto.da, salto.a))})`,
                background: 'repeating-linear-gradient(90deg, #1d4ed8 0 3px, transparent 3px 6px)', opacity: .55 }} />
            )}
          </div>
          <div style={{ position: 'relative', height: '1.1rem', fontSize: '.75rem', color: 'var(--c-text-2)' }}>
            {/* Le parole si scrivono solo dove c'è posto: vicine alla soglia si sovrapponevano. */}
            {Math.abs(annualGross - tetto) / scala > 0.1 && (
              <span style={{ position: 'absolute', left: pct(annualGross), transform: 'translateX(-100%)', whiteSpace: 'nowrap' }}>oggi</span>
            )}
            {(bonus.income - annualGross) / scala > 0.08 && Math.abs(bonus.income - tetto) / scala > 0.08 && bonus.income / scala < 0.92 && (
              <span style={{ position: 'absolute', left: pct(bonus.income), transform: 'translateX(-50%)', whiteSpace: 'nowrap' }}>dic.</span>
            )}
            <span style={{ position: 'absolute', left: pct(tetto), padding: '0 4px', transform: tetto / scala > 0.85 ? 'translateX(-100%)' : 'none', color: ROSSO, fontWeight: 700, whiteSpace: 'nowrap' }}>soglia</span>
          </div>
        </div>
      )}

      {salto && !sospeso && <AvvisoSalto salto={salto} />}

      {/* Prima «di questo passo», poi «se la superi»: due situazioni, due titoli. */}
      {dicembre && cong && (
        sullAnno ? (() => {
          // RISPETTO A FERMARSI ALLA SOGLIA (22/12/2026, chi mantiene il progetto: «quello che
          // interessa è se a fine anno si è guadagnato o perso»). Stessi tasselli, le voci di
          // `confrontoConSoglia`: in rosso quanto costa la soglia, in verde le ore in più.
          const soglia = -(sullAnno.bonus + sullAnno.tasse + sullAnno.indennita);
          const tot = sullAnno.totale;
          return (
            <Dicembre titolo="Rispetto a fermarti alla soglia" nomeMeno="soglia" nomePiu="ore in più"
              ripreso={soglia} reso={sullAnno.lavoro} saldo={`${tot >= 0 ? '+' : '−'}${euroCella(Math.abs(tot))}`}
              colore={tot >= 0 ? VERDE : ROSSO} onApri={onPerche} stima={daCopiare} onCopia={onApriConguaglio}
              perche={perche} rate={false}
              nota={<>In busta a dicembre il conguaglio fa {saldoConSegno(conguaglio)}. </>} />
          );
        })() : (
        <Dicembre ripreso={righe.ripreso} reso={righe.reso} saldo={saldoConSegno(conguaglio)}
          colore={cong.colore} onApri={onApriConguaglio} stima={daCopiare} onCopia={onApriConguaglio}
          perche={perche} rate={rischio.rateizzabile} />)
      )}
      {bilancia && (
        <Riga icona="meno" colore={ROSSO} titolo={inOre ? (posizione === POSIZIONE.DENTRO ? 'Perché ci perdi?' : 'Perché in mezzo ci perdi?') : posizione === POSIZIONE.DENTRO ? 'Ci perdi al massimo' : 'Se la superi, ci perdi al massimo'}
          sotto={null} valore={inOre ? '' : `~${euroCella(costo.perditaMax)}/anno`}
          onClick={() => setBilanciaAperta((v) => !v)} />
      )}
      {bilancia && bilanciaAperta && (
        <Bilancia titolo={posizione === POSIZIONE.DENTRO ? 'Perché ci perdi poco' : 'Se la superi'}
          perso={-costo.voci.bonus} compensa={-costo.voci.bonus - costo.perditaMax} colore={ROSSO}
          conclusione={`Superarla ti costa al massimo ~${euroCella(costo.perditaMax)} l'anno`}
          sotto={inOre ? `e con ${scalino.orePari} ore in più da oggi torni in pari` : margineInOre(costo.larghezzaBuca, settings) > 0 ? `e bastano ~${margineInOre(costo.larghezzaBuca, settings)} ore in più per recuperarli` : null} />
      )}
      {cong && !dicembre && (
        <Riga icona="dicembre" colore={cong.colore} titolo={cong.titolo} sotto={(SOTTO_CONGUAGLIO[conguaglio.direzione] ?? SOTTO_CONGUAGLIO.incerta).replace('a dicembre', fineQuestAnno ? 'nell\'ultima busta' : 'a dicembre')}
          valore={cong.valore} onClick={onApriConguaglio} />
      )}
      {/* Vicino alla soglia il conguaglio dipende dal tratt. integrativo già preso, e
          dei mesi del montante l'app conosce solo il totale lordo: diviso in parti
          uguali, a chi aveva mesi alterni dava «mai preso» (dicembre 2026). Una riga,
          non una domanda: tace appena la cifra c'è. */}
      {cong && daCopiare && !sospeso && (vicino || posizione === POSIZIONE.DENTRO) && (
        <p className="bonus-strip-note" style={{ margin: '.1rem 0 .4rem' }}>
          Fino a {MESI[conguaglio.meseMontante]} l'app vede solo il totale delle buste, quindi questa cifra è una stima.{' '}
          <button type="button" className="linklike" onClick={onApriConguaglio}>Scrivi il tratt. integrativo già preso</button>
        </p>
      )}
      {!sospeso && daRestituire > 0 && !bilancia && (
        <Riga icona="restituisci" colore={ROSSO} titolo={posizione === POSIZIONE.DENTRO ? 'Trattenuta a dicembre' : 'Se la superi, trattenuta a dicembre'}
          sotto="ma te ne tornano quasi altrettanti in tasse" valore={euroCella(daRestituire)} />
      )}

      {/* Fondo pensione: funzione futura, spenta dal flag (config/features.js). */}
      {ENABLE_FONDO_PENSIONE && !sospeso && anno && <FondoPensione lordoAnno={bonus.income} settings={settings} anno={anno} />}
      {avvisoMontante}

      {/* 4) I DETTAGLI: la soglia in euro (prima il lordo, poi i 15.000 di ogni guida),
          le cifre della barra e la simulazione del premio, che affianca e non sostituisce. */}
      {!sospeso && (
        <details style={{ marginTop: '.5rem' }}>
          <summary className="bonus-strip-note" style={{ cursor: 'pointer' }}>Dettagli</summary>
          {tetto > 0 && (
            <p className="ti-soglia">
              La tua soglia lorda è <strong>~{euroCella(tetto)}</strong> l'anno
              {' '}<span className="soglia-lorda">(15.000 € di reddito, cioè lordo meno contributi{
                Number(settings.fondoPensionePct) || Number(settings.cassaSanitariaEuro) ? ' e fondi' : ''})</span>.
            </p>
          )}
          {tetto > 0 && (
            <div className={`ti-legenda ti-barra ti-barra--${classe}`} style={{ margin: '.4rem 0 0' }}>
              <span><i className="ti-segno" />finora {euroCella(annualGross)}</span>
              <span><i className="ti-segno ti-segno--previsto" />a dicembre {euroCella(bonus.income)}</span>
              <span><i className="ti-segno ti-segno--soglia" />soglia {euroCella(tetto)}</span>
            </div>
          )}
          {bilancia && daRestituire > 0 && (
            <p className="bonus-strip-note">
              Dei {euroCella(-costo.voci.bonus)} di tratt. integrativo, {euroCella(daRestituire)} li hai già presi:
              se la superi li ridai a dicembre, e lo stesso conguaglio ti rende le tasse in più.
            </p>
          )}
          {puoSimulareBonus && (
            <div className="simula-bonus">
              <label className="check-row" htmlFor="simula-bonus">
                <input id="simula-bonus" type="checkbox" checked={simulaBonus} onChange={(e) => setSimulaBonus(e.target.checked)} />
                <span>E se prendessi i {formatCurrency(monthlyBonusAmount)} <strong>tutti i mesi</strong> da qui a dicembre?</span>
              </label>
              {simulaBonus && (
                <p className="simula-bonus-esito">
                  <span>A dicembre <strong>{euroCella(proiezioneBonusOgniMese.value)}</strong>{' '}
                    <span className="simula-bonus-delta">(+{euroCella(differenzaBonus)})</span></span>
                  {esitoSimulazione && (
                    <strong className={`simula-bonus-ti simula-bonus-ti--${esitoSimulazione.tono}`}>{esitoSimulazione.testo}</strong>
                  )}
                  {conguaglioSimulato && (
                    <span className="simula-bonus-conguaglio">
                      Conguaglio: <strong>{scriviForchetta(conguaglioSimulato)}</strong> (adesso: {forchettaScritta}).
                      {' '}Solo una simulazione.
                    </span>
                  )}
                </p>
              )}
            </div>
          )}
        </details>
      )}
    </div>
  );
}

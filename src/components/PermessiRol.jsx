// I permessi (ROL ed ex festività) nel riepilogo (novembre 2026, mockup B): una
// riga con le ore rimaste e, soprattutto, ENTRO QUANDO usarle. Nel Turismo
// quelli non goduti entro settembre dell'anno dopo si pagano: chi vuole il
// riposo e non i soldi deve sapere quali ore scadono prima. Le ore si dividono
// per anno di maturazione, e ogni anno ha la sua data (`lottiPermessi()`).
//
// Il punto di partenza è la riga «Permessi» della busta, come il montante: si
// legge dal PDF (lo stesso lettore di «Confronta con la busta», sul telefono)
// o si scrive a mano: bastano le ore che restano e il mese (novembre 2026), perché
// l'anno di ogni ora il motore lo deduce dalla data di assunzione.
//
// La riga nel riepilogo compare SOLO con una scadenza entro tre mesi: il resto
// dell'anno non ha niente da dire, e la si apre da Impostazioni › Ferie, permessi e
// malattia. Niente «poi te le pagano» (scelta di chi mantiene il progetto): si dice
// entro quando usarle, non cosa succede se no.

import { useMemo, useRef, useState } from 'react';
import { lottiPermessi, regolePermessi, prossimaScadenza } from '../motore/permessi';
import useModalDismiss from '../hooks/useModalDismiss';
import { fileTroppoGrande } from '../utils/limiti-file';
import useOccupato from '../hooks/useOccupato';

const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
const ore = (n) => `${String(Math.round(n * 10) / 10).replace('.', ',')} h`;
const data = (iso) => { const [a, m, g] = iso.split('-').map(Number); return `${g} ${MESI[m - 1].slice(0, 3)} ${a}`; };
const num = (v) => { const n = Number(String(v).replace(',', '.')); return Number.isFinite(n) ? n : 0; };

function Busta({ busta, chiediAssunzione, onSalva }) {
  const [riga, setRiga] = useState({
    mese: busta ? `${busta.anno}-${String(busta.mese).padStart(2, '0')}` : '',
    saldo: busta?.saldo ?? '', assunzione: '',
  });
  const [errore, setErrore] = useState('');
  const file = useRef(null);
  const leggi = async (f) => {
    setErrore('');
    const grande = fileTroppoGrande(f, 'cedolino');
    if (grande) { setErrore(grande); return; }
    try {
      const [{ righeDaByte, inflateBrowser }, { leggiCedolinoDaRighe }] = await Promise.all([import('../utils/cedolino'), import('../utils/leggi-cedolino')]);
      const fx = leggiCedolinoDaRighe(await righeDaByte(new Uint8Array(await f.arrayBuffer()), inflateBrowser));
      const p = fx.ratei?.permessi;
      if (!p || !fx.periodo) { setErrore('In questo PDF non trovo la riga dei permessi: scrivila qui sotto.'); return; }
      onSalva({ anno: fx.periodo.anno, mese: fx.periodo.mese, ...p });
    } catch { setErrore('Non riesco a leggere questo PDF: scrivi le ore qui sotto.'); }
  };
  // Solo il saldo: residuo, maturato e goduto non si chiedono più a mano, l'anno di
  // ogni ora lo deduce `lottiPermessi()`. Il PDF continua a portarli tutti.
  const salva = () => {
    const [a, m] = riga.mese.split('-').map(Number);
    const saldo = num(riga.saldo);
    if (!(a > 0) || !(saldo > 0)) { setErrore('Servono le ore che restano e il mese della busta.'); return; }
    if (chiediAssunzione && !riga.assunzione) { setErrore('Serve la data di assunzione: dice quante ore si maturano ogni anno.'); return; }
    onSalva({ anno: a, mese: m, saldo }, chiediAssunzione ? riga.assunzione : null);
  };
  return (
    <>
      <input ref={file} type="file" accept="application/pdf" hidden onChange={(e) => e.target.files?.[0] && leggi(e.target.files[0])} />
      <button type="button" className="btn btn-primary btn--full" onClick={() => file.current?.click()}>Leggila dal PDF della busta</button>
      <p className="form-hint" style={{ textAlign: 'center' }}>oppure scrivila tu</p>
      <label className="form-label" htmlFor="pr-saldo">Ore di permesso che ti restano</label>
      <input id="pr-saldo" className="form-input" inputMode="decimal" value={riga.saldo} onChange={(e) => setRiga({ ...riga, saldo: e.target.value })} />
      <p className="form-hint" style={{ marginTop: '.25rem' }}>In busta: riquadro <b>Ratei</b>, riga <b>Permessi</b>, colonna Saldo.</p>
      <label className="form-label" htmlFor="pr-mese" style={{ marginTop: '.5rem' }}>Della busta di</label>
      <input id="pr-mese" type="month" className="form-input" value={riga.mese} onChange={(e) => setRiga({ ...riga, mese: e.target.value })} />
      {chiediAssunzione && (
        <>
          <label className="form-label" htmlFor="pr-assunzione" style={{ marginTop: '.5rem' }}>Data di assunzione</label>
          <input id="pr-assunzione" type="date" className="form-input" value={riga.assunzione} onChange={(e) => setRiga({ ...riga, assunzione: e.target.value })} />
        </>
      )}
      {errore && <p className="form-hint" style={{ color: '#dc2626' }}>{errore}</p>}
      <button type="button" className="btn btn-secondary btn--full" style={{ marginTop: '.6rem' }} onClick={salva}>Usa questi numeri</button>
    </>
  );
}

function Finestra({ busta, conti, settings, oggi, onSalva, onChiudi }) {
  const ref = useRef(null);
  useModalDismiss(ref, onChiudi, true);
  useOccupato('permessiRol', true);
  const [cambia, setCambia] = useState(!busta);
  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onChiudi()}>
      <div ref={ref} className="modal" role="dialog" aria-modal="true" aria-label="Permessi">
        <div className="modal-header">
          <h2 className="modal-title">Permessi (ROL)</h2>
          <button type="button" className="modal-close" onClick={onChiudi} aria-label="Chiudi">✕</button>
        </div>
        <div className="modal-form">
          {cambia || !conti ? (
            <Busta busta={busta} chiediAssunzione={!settings.hireDate}
              onSalva={(b, assunzione) => { onSalva(b, assunzione); setCambia(false); }} />
          ) : (
            <>
              {conti.lotti.map((l, i) => {
                const sc = prossimaScadenza({ lotti: [l] }, oggi);
                const vicina = i === 0 && sc.giorni <= GIORNI_VICINA;
                return (
                  <div key={l.anno} style={{ borderTop: '1px solid var(--c-border)', padding: '.55rem 0' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                      <strong style={{ fontSize: '1.15rem', color: vicina ? 'var(--c-warning-text)' : undefined }}>{ore(l.ore)}</strong>
                      <span style={{ fontSize: '.8rem', color: 'var(--c-text-2)' }}>maturate nel {l.anno}</span>
                    </div>
                    <div>da usare entro il <b>{data(sc.entro)}</b></div>
                  </div>
                );
              })}
              {conti.pagati.map((l) => (
                <p key={l.anno} className="form-hint">{ore(l.ore)} sono del {l.anno} e la scadenza è passata: controlla la riga Permessi della prossima busta.</p>
              ))}
              <p className="form-hint">Si usano prima le ore più vecchie. CCNL Turismo, art. 114.{' '}
                Dalla busta di {MESI[busta.mese - 1]} {busta.anno} · <button type="button" className="linklike" onClick={() => setCambia(true)}>cambia</button></p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// Tre mesi: abbastanza per organizzarsi, non tanto da far vivere la riga tutto l'anno.
const GIORNI_VICINA = 92;

/**
 * I permessi, in due posti. Nel riepilogo (`dove="riepilogo"`) una riga che compare
 * solo con una scadenza entro tre mesi; in Impostazioni (`dove="impostazioni"`)
 * sempre, perché è da lì che si scrive la busta. Solo coi contratti che hanno i permessi.
 */
export default function PermessiRol({ settings, turni, oggi, onUpdateSettings, dove = 'riepilogo' }) {
  const [aperta, setAperta] = useState(false);
  const busta = settings.permessiBusta || null;
  const conti = useMemo(() => (busta ? lottiPermessi({ busta, turni, settings, oggi }) : null), [busta, turni, settings, oggi]);
  if (!regolePermessi(settings) || !onUpdateSettings) return null;
  const sc = prossimaScadenza(conti, oggi);
  const vicina = !!sc && sc.giorni >= 0 && sc.giorni <= GIORNI_VICINA;
  if (dove === 'riepilogo' && !vicina) return null;
  const totale = conti ? conti.totale : 0;
  const quota = sc && totale > 0 ? (sc.ore / totale) * 100 : 0;
  const salva = (b, assunzione) => onUpdateSettings(assunzione ? { permessiBusta: b, hireDate: assunzione } : { permessiBusta: b });
  return (
    <>
      <button type="button" onClick={() => setAperta(true)}
        style={{ display: 'block', width: '100%', textAlign: 'left', font: 'inherit', color: 'inherit', cursor: 'pointer',
          background: vicina ? 'var(--c-warning-light)' : 'none',
          border: `1px solid ${vicina ? '#f3c98a' : 'var(--c-border)'}`, borderRadius: 10, padding: '.55rem .7rem', margin: '.7rem 0 0' }}>
        <span style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <span className="summary-label">Permessi (ROL)</span>
          <strong style={{ fontSize: '1.05rem' }}>{conti ? ore(totale) : 'dalla busta ›'}</strong>
        </span>
        {vicina && (
          <>
            <span style={{ display: 'flex', height: 8, borderRadius: 4, overflow: 'hidden', margin: '.35rem 0 .25rem', background: '#bfdbfe' }}>
              <span style={{ width: `${quota}%`, background: 'var(--c-warning)' }} />
            </span>
            <span style={{ display: 'block', fontSize: '.78rem', fontWeight: 600, color: 'var(--c-warning-text)' }}>
              {ore(sc.ore)} da usare entro il {data(sc.entro)} ›
            </span>
          </>
        )}
        {!conti && <span style={{ display: 'block', fontSize: '.78rem', color: 'var(--c-text-2)' }}>Quante ore hai e entro quando usarle</span>}
        {conti && !vicina && sc && (
          <span style={{ display: 'block', fontSize: '.78rem', color: 'var(--c-text-2)' }}>le prime {ore(sc.ore)} entro il {data(sc.entro)} ›</span>
        )}
      </button>
      {aperta && <Finestra busta={busta} conti={conti} settings={settings} oggi={oggi} onChiudi={() => setAperta(false)} onSalva={salva} />}
    </>
  );
}

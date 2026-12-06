// «Mi riprendono il tratt. integrativo: ci perdo?» dentro l'app (novembre 2026,
// mockup B1). Chi arriva senza turni — da un link, da Google, da un collega —
// ha in testa questa domanda e nessun dato inserito: una riga SOTTO il
// calendario (dicembre 2026: in cima, accanto a «Turni da un messaggio» e col
// tono d'allarme, era la prima cosa che vedeva chi apriva l'app vuota), niente
// cifre finché non la tocca. Toccata, una finestra
// chiede un dato solo (il lordo dell'anno, col contratto accanto) e risponde
// con la stessa bilancia del riquadro. Appena ci sono turni la riga sparisce:
// risponde il riquadro, coi numeri veri.
//
// Il link `?ciperdo` apre l'app con la finestra già aperta, anche a chi ha già
// i turni: è il link da mandare a un collega.
//
// La regola sul messaggio (docs/piano-per-agenti.md): accanto al tratt.
// integrativo ripreso ci sono sempre le tasse che tornano. Cifre da `ciPerdo()`
// (motore/restituzione.js); la finestra non salva niente, è una simulazione.

import { useMemo, useRef, useState } from 'react';
import { ciPerdo, POSIZIONE } from '../motore/restituzione';
import { scalinoInLordo } from '../motore/scalino-ore';
import { CONTRATTI } from '../motore/contratti/index.js';
import { euroCella } from '../utils/formato';
import useModalDismiss from '../hooks/useModalDismiss';
import useOccupato from '../hooks/useOccupato';
import Icona from './Icona';
import Bilancia from './Bilancia';

const VERDE = '#059669', ROSSO = '#dc2626', AZZURRO = '#2563eb', GRIGIO = '#64748b';
const DAL_LINK = (() => {
  try { return new URLSearchParams(window.location.search).has('ciperdo'); } catch { return false; }
})();

// «16.700», «16700,50», «16 700 €»: chi scrive una cifra in italiano mette i punti.
const leggiEuro = (testo) => {
  const pulito = String(testo).replace(/[^\d,.]/g, '').replace(/\./g, '').replace(',', '.');
  const n = Number(pulito);
  return Number.isFinite(n) ? n : 0;
};
const tondo = (n) => Math.round(Math.abs(n) / 10) * 10;

// Il disegno dello scalino attorno alla soglia, con «tu» (dicembre 2026: «fallo più
// visivo»). Punti e posizione da `scalinoInLordo` (motore/scalino-ore.js).
function Curva({ s, colore }) {
  const X = (g) => 20 + ((g - s.da) / (s.a - s.da)) * 300;
  const nette = s.punti.map((p) => p.netto);
  const mn = Math.min(...nette), mx = Math.max(...nette);
  const Y = (e) => 100 - ((e - mn) / ((mx - mn) || 1)) * 84;
  const tratto = (g1, g2) => s.punti.filter((p) => p.lordo >= g1 && p.lordo <= g2)
    .map((p) => `${X(p.lordo).toFixed(1)},${Y(p.netto).toFixed(1)}`).join(' ');
  const dopo = s.punti.find((p) => p.lordo > s.tetto);
  const etichetta = s.fuori === 'dopo' ? 'tu, più in là →' : s.fuori === 'prima' ? '← tu, più indietro' : 'tu';
  const largo = s.fuori ? 88 : 44;
  const tx = Math.min(Math.max(X(s.tu.lordo), 20 + largo / 2), 320 - largo / 2);
  return (
    <svg viewBox="0 -26 340 158" style={{ width: '100%', display: 'block', margin: '.5rem 0 .1rem' }} role="img"
      aria-label={`Il netto al crescere del lordo: alla soglia cala di ${euroCella(-dopo.netto)}, poi risale fino al pari`}>
      <polygon points={`${X(s.tetto)},${Y(0)} ${tratto(dopo.lordo, s.pareggio)} ${X(s.pareggio)},${Y(0)}`} fill="#fecaca" opacity=".7" />
      <line x1={X(s.tetto)} y1={Y(0)} x2={X(s.pareggio)} y2={Y(0)} stroke={VERDE} strokeWidth="1.5" strokeDasharray="4 3" />
      <line x1="20" y1="110" x2="320" y2="110" stroke="var(--c-border)" />
      <polyline points={tratto(s.da, s.tetto)} fill="none" stroke={AZZURRO} strokeWidth="3.5" strokeLinecap="round" />
      <line x1={X(s.tetto)} y1={Y(0)} x2={X(dopo.lordo)} y2={Y(dopo.netto)} stroke={ROSSO} strokeWidth="2" strokeDasharray="3 3" />
      <polyline points={tratto(dopo.lordo, s.pareggio)} fill="none" stroke={ROSSO} strokeWidth="3.5" strokeLinecap="round" />
      <polyline points={tratto(s.pareggio, s.a)} fill="none" stroke={VERDE} strokeWidth="3.5" strokeLinecap="round" />
      <g fontSize="13" fontWeight="700">
        <text x={X(s.tetto) - 4} y="127" fill={AZZURRO} textAnchor="end">soglia</text>
        <text x={X(s.pareggio) + 4} y="127" fill={VERDE}>in pari</text>
      </g>
      <circle cx={X(s.tu.lordo)} cy={Y(s.tu.netto)} r="7" fill={colore} stroke="#fff" strokeWidth="3" />
      <g transform={`translate(${tx},${Y(s.tu.netto) - 16})`}>
        <rect x={-largo / 2} y="-14" width={largo} height="18" rx="9" fill="var(--c-text)" />
        <text y="-1" fill="#fff" fontSize="12" fontWeight="700" textAnchor="middle">{etichetta}</text>
      </g>
    </svg>
  );
}

// La risposta in grande, nel colore della zona: azzurro sotto (calmo: non c'è niente
// da temere), rosso nello scalino, verde oltre.
function Esito({ colore, numero = null, titolo, sotto }) {
  return (
    <div style={{ display: 'flex', gap: '.7rem', alignItems: 'center', marginTop: '.9rem', padding: '.75rem .9rem',
      borderRadius: 14, background: `${colore}12`, border: `1.5px solid ${colore}` }}>
      {numero && <div style={{ fontSize: '1.6rem', fontWeight: 800, color: colore, whiteSpace: 'nowrap' }}>{numero}</div>}
      <div style={{ lineHeight: 1.3 }}><strong style={{ display: 'block' }}>{titolo}</strong>
        <span style={{ fontSize: '.85rem', color: 'var(--c-text-2)' }}>{sotto}</span></div>
    </div>
  );
}

function Risposta({ lordo, impostazioni }) {
  const r = useMemo(() => ciPerdo(lordo, impostazioni), [lordo, impostazioni]);
  const s = useMemo(() => scalinoInLordo(lordo, impostazioni), [lordo, impostazioni]);
  const [perche, setPerche] = useState(false);
  if (!(lordo > 0)) return null;
  if (r.posizione === POSIZIONE.SOTTO && !r.spetta) {
    return <Esito colore={GRIGIO} titolo="Con questo lordo il tratt. integrativo non spetta"
      sotto="le detrazioni azzerano già l'IRPEF, quindi non c'è niente da riprendere" />;
  }
  const esito = r.posizione === POSIZIONE.SOTTO
    ? { colore: AZZURRO, numero: `~${euroCella(tondo(r.margine))}`, titolo: 'No: sei sotto la soglia', sotto: 'lordi prima di superarla, in tutto l\'anno' }
    : r.posizione === POSIZIONE.DENTRO
      ? { colore: ROSSO, numero: `−${euroCella(tondo(r.totale))}`, titolo: 'Sì, per ora ci perdi',
        sotto: r.mancaPareggio > 0 ? `bastano ~${euroCella(tondo(r.mancaPareggio))} lordi in più per tornare in pari` : 'l\'anno' }
      : { colore: VERDE, numero: `+${euroCella(tondo(r.totale))}`, titolo: 'No, ci guadagni',
        sotto: 'rispetto a fermarti alla soglia. La trattenuta di dicembre è normale' };
  return (
    <>
      <Esito {...esito} />
      {s && <Curva s={s} colore={esito.colore} />}
      {s && <p className="form-hint" style={{ textAlign: 'center', margin: 0 }}>quanto ti resta in tasca, al crescere del lordo dell'anno</p>}
      {r.posizione !== POSIZIONE.SOTTO && (
        <p style={{ margin: '.5rem 0 0', textAlign: 'center' }}>
          <button type="button" className="linklike" onClick={() => setPerche((v) => !v)}>{perche ? 'Chiudi' : 'perché?'}</button>
        </p>
      )}
      {perche && r.posizione !== POSIZIONE.SOTTO && (
        <Bilancia titolo={`A ${euroCella(lordo)} lordi`} perso={r.perso} compensa={r.compensa} colore={esito.colore}
          etichettaCompensa={r.posizione === POSIZIONE.OLTRE ? 'Tasse in meno e lavoro in più' : undefined}
          conclusione={r.posizione === POSIZIONE.OLTRE ? `In tasca hai ~${euroCella(tondo(r.totale))} in più` : `Superarla ti costa ~${euroCella(tondo(r.totale))} l'anno`} />
      )}
    </>
  );
}

function Finestra({ settings, onChiudi }) {
  const ref = useRef(null);
  useModalDismiss(ref, onChiudi, true);
  useOccupato('ciPerdo', true);
  const [testo, setTesto] = useState('');
  const [ccnl, setCcnl] = useState(settings.ccnl || '');
  const impostazioni = useMemo(() => ({ ...settings, ccnl }), [settings, ccnl]);
  const lordo = leggiEuro(testo);
  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onChiudi()}>
      <div ref={ref} className="modal" role="dialog" aria-modal="true" aria-label="Ci perdo?">
        <div className="modal-header">
          <h2 className="modal-title">Ci perdo?</h2>
          <button type="button" className="modal-close" onClick={onChiudi} aria-label="Chiudi">✕</button>
        </div>
        <div className="modal-form">
          <p className="form-hint" style={{ marginTop: 0 }}>Metti il lordo dell'anno: ti dico se superare la soglia ti costa.</p>
          <div style={{ display: 'flex', gap: '.5rem' }}>
            <div style={{ flex: 1 }}>
              <label className="form-label" htmlFor="cp-lordo">Lordo dell'anno</label>
              <input id="cp-lordo" className="form-input" inputMode="decimal" placeholder="es. 16.000" value={testo}
                onChange={(e) => setTesto(e.target.value)} style={{ fontWeight: 700 }} />
            </div>
            <div style={{ flex: 1 }}>
              <label className="form-label" htmlFor="cp-ccnl">Contratto</label>
              <select id="cp-ccnl" className="form-input" value={ccnl} onChange={(e) => setCcnl(e.target.value)}>
                <option value="">Non lo so</option>
                {Object.values(CONTRATTI).map((c) => <option key={c.codice} value={c.codice}>{c.nome}</option>)}
              </select>
            </div>
          </div>
          <Risposta lordo={lordo} impostazioni={impostazioni} />
          <p className="form-hint">Stima BETA su un solo datore di lavoro: non conosce altri redditi, figli e spese. Segna i turni e si fa da sola.</p>
        </div>
      </div>
    </div>
  );
}

/** La riga per chi non ha turni, e la finestra (anche dal link `?ciperdo`). */
export default function CiPerdo({ settings, riga }) {
  const [aperta, setAperta] = useState(DAL_LINK);
  const chiudi = () => {
    setAperta(false);
    if (DAL_LINK) { try { window.history.replaceState({}, '', window.location.pathname); } catch { /* niente */ } }
  };
  return (
    <>
      {riga && (
        <button type="button" className="ci-perdo-riga" onClick={() => setAperta(true)}>
          <span className="ci-perdo-riga-icona"><Icona nome="bilancia" /></span>
          <span>Temi la trattenuta di dicembre? <strong>Fai il conto ›</strong></span>
        </button>
      )}
      {aperta && <Finestra settings={settings} onChiudi={chiudi} />}
    </>
  );
}

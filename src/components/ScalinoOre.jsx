// Lo scalino dei 15.000 in ORE, nel riquadro del tratt. integrativo (dicembre
// 2026, mockup «D» scelto da chi mantiene il progetto). La domanda è «quante ore
// posso ancora fare?», e la risposta sono due numeri: quante ne stanno sotto la
// soglia e quante ne servono per uscire dalla buca. Sotto, le barre: quanto si
// perde, ora per ora oltre la soglia, fino al pari.
// Qui non si calcola niente: punti e ore sono di `scalinoInOre` (motore).

import { useState } from 'react';
import { euroCella } from '../utils/formato';

const VERDE = '#059669', ARANCIO = '#d97706', ROSSO = '#dc2626';

function Tassello({ colore, numero, testo }) {
  return (
    <div style={{ flex: 1, border: `1.5px solid ${colore}`, background: `${colore}12`, borderRadius: 12, padding: '.5rem .7rem' }}>
      <div style={{ fontSize: '1.6rem', fontWeight: 800, color: colore, lineHeight: 1.1 }}>{numero}</div>
      <div style={{ fontSize: '.82rem', lineHeight: 1.25, marginTop: '.15rem' }}>{testo}</div>
    </div>
  );
}

// Le barre della perdita (11/12/2026, chieste da chi mantiene il progetto: «per
// ogni ora in più ti diceva quanto perdevi»): una barra per ora intera oltre la
// soglia, appesa allo zero, lunga quanto si perde rispetto a fermarsi appena
// sotto. Si accorciano ora dopo ora; dal pari, verdi e verso l'alto. Toccata
// una barra, la riga sotto dice la sua cifra. Cifre di `perditaOraPerOra` (motore).
function Barre({ righe, settimana }) {
  const [scelta, setScelta] = useState(0);
  const W = 340, SX = 6, DX = 334, ZERO = 26, FONDO = 112;
  const peggio = Math.max(1, ...righe.map((r) => -r.netto));
  const passo = (DX - SX) / righe.length;
  const H = (e) => (Math.abs(e) / peggio) * (FONDO - ZERO);
  const pari = righe.find((r) => r.netto >= 0);
  const r = righe[Math.min(scelta, righe.length - 1)];
  const colore = r.netto < 0 ? ROSSO : VERDE;
  const oltre = settimana ? ` oltre le ${String(settimana).replace('.', ',')} h della settimana` : '';
  return (
    <div style={{ margin: '.4rem 0 .3rem' }}>
      <svg viewBox={`0 0 ${W} 152`} style={{ width: '100%', display: 'block' }} role="img"
        aria-label={`Quanto perdi ora per ora: con ${righe[0].ore} ore in più ${euroCella(-righe[0].netto)}${pari ? `, in pari dopo ${pari.ore} ore` : ''}`}>
        {righe.map((x, i) => {
          const h = H(x.netto), sel = i === scelta;
          return (
            <g key={x.ore} onClick={() => setScelta(i)} style={{ cursor: 'pointer' }}>
              <rect x={SX + i * passo} y={0} width={passo} height={152} fill="transparent" />
              <rect x={SX + i * passo + passo * 0.14} y={x.netto < 0 ? ZERO : ZERO - h} width={passo * 0.72} height={Math.max(1.5, h)}
                rx="1.5" fill={x.netto < 0 ? ROSSO : VERDE} opacity={sel ? 1 : 0.45} />
            </g>
          );
        })}
        <line x1={SX} y1={ZERO} x2={DX} y2={ZERO} stroke="var(--c-text-2)" strokeWidth="1" />
        <g fontSize="12" fontWeight="700" pointerEvents="none">
          <text x={SX + passo / 2} y={ZERO + H(righe[0].netto) + 13} fill={ROSSO}>−{euroCella(-righe[0].netto)}</text>
          {pari && <text x={SX + (righe.indexOf(pari) + 0.5) * passo} y={ZERO - 15} fill={VERDE} textAnchor="middle">in pari</text>}
          <text x={SX} y="148" fill="var(--c-text-2)">{righe[0].ore ? `+${righe[0].ore} h` : 'oggi'}</text>
          {pari && <text x={SX + (righe.indexOf(pari) + 0.5) * passo} y="148" fill={VERDE} textAnchor="middle">+{pari.ore} h</text>}
        </g>
      </svg>
      <div style={{ fontSize: '.95rem', marginTop: '.2rem' }}>
        {r.ore ? <>Con <b>{r.ore} h</b> in più{oltre}</> : <>Così come sei oggi</>}:{' '}
        {r.netto < 0
          ? <>perdi <b style={{ color: colore }}>{euroCella(-r.netto)}</b> rispetto a fermarti sotto la soglia</>
          : r.netto === 0 ? <b style={{ color: colore }}>sei in pari</b>
            : <>hai <b style={{ color: colore }}>{euroCella(r.netto)}</b> in più che a fermarti sotto la soglia</>}
      </div>
      <div className="bonus-strip-note" style={{ margin: '.1rem 0 0' }}>Netti nell'anno. Tocca una barra per vedere la sua ora.</div>
    </div>
  );
}

// Ore e minuti al quarto d'ora per difetto, come le stampa la busta: «1 h 45».
const oreMinuti = (h) => {
  const q = Math.floor(h * 4 + 1e-9) / 4;
  const ore = Math.floor(q), min = Math.round((q - ore) * 60);
  return ore && min ? `${ore} h ${min}` : ore ? `${ore} h` : `${min} min`;
};
const virgola = (h) => (Math.round(h * 10) / 10).toLocaleString('it-IT');

// Il totale delle ore che restano (mockup «E», dicembre 2026): un numero solo, e
// accanto la condizione senza la quale non vale. Cifre di `oreAncora` (motore).
function Ancora({ a, settimana, perche, righe }) {
  return (
    <div>
      <div style={{ border: `1.5px solid ${ARANCIO}`, background: `${ARANCIO}12`, borderRadius: 12, padding: '.6rem .8rem', margin: '.45rem 0 .6rem' }}>
        <div style={{ fontSize: '.95rem' }}>Da oggi a fine anno puoi lavorare ancora</div>
        <div style={{ fontSize: '2.3rem', fontWeight: 800, color: ARANCIO, lineHeight: 1.1 }}>~{Math.floor(a.ore)} h</div>
        <div style={{ fontSize: '.95rem' }}>e tieni il tratt. integrativo</div>
      </div>
      {righe && <Barre righe={righe} settimana={settimana} />}
      {a.ultimoMese && (
        <div style={{ fontSize: '.9rem', margin: '0 .1rem .5rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Segnate a dicembre</span><b>{virgola(a.segnateMese)} h</b></div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Al massimo, a dicembre</span><b>~{Math.floor(a.segnateMese + a.ore)} h</b></div>
        </div>
      )}
      <p className="bonus-strip-note" style={{ margin: '.2rem 0' }}>
        Di queste, al massimo <b>{oreMinuti(a.margine)}</b> oltre le {settimana ? `${virgola(settimana)} h` : 'ore del contratto'} settimanali,{' '}
        {a.ultimoMese ? 'in tutto il mese' : 'in tutto, fino a fine anno'}. Oltre, perdi il tratt. integrativo. {perche}
      </p>
    </div>
  );
}

export default function ScalinoOre({ scalino: s, perche }) {
  const sotto = s.xSoglia > 0;
  if (sotto && s.ancora) return <Ancora a={s.ancora} settimana={s.oreSettimana} perche={perche} righe={s.perditaOraPerOra} />;
  return (
    <div>
      <div style={{ fontWeight: 700, fontSize: '1.05rem', margin: '.45rem 0 .5rem' }}>
        {sotto ? 'Quante ore in più puoi ancora fare?' : 'Quante ore in più per uscirne?'}
      </div>
      <div style={{ display: 'flex', gap: '.6rem' }}>
        {sotto && <Tassello colore={ARANCIO} numero={`~${s.oreSoglia} h`} testo="in più, e tieni il tratt. integrativo" />}
        <Tassello colore={VERDE} numero={`${s.orePari} h`} testo={sotto ? 'in tutto da oggi, per uscire dallo scalino' : 'da oggi, per uscire dallo scalino'} />
      </div>
      <Barre righe={s.perditaOraPerOra} settimana={s.oreSettimana} />
      <p className="bonus-strip-note" style={{ textAlign: 'center', margin: '.35rem 0 .2rem' }}>
        {s.oreSettimana && <>In più vuol dire oltre le {String(s.oreSettimana).replace('.', ',')} h della settimana: quelle dentro sono già nello stipendio e non cambiano la busta. </>}
        {perche}
      </p>
    </div>
  );
}

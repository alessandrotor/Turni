// Lo scalino dei 15.000 in ORE, nel riquadro del tratt. integrativo (dicembre
// 2026, mockup «D» scelto da chi mantiene il progetto). La domanda è «quante ore
// posso ancora fare?», e la risposta sono due numeri: quante ne stanno sotto la
// soglia e quante ne servono per uscire dalla buca. Sotto, il disegno del netto
// ora per ora: sale, alla soglia cade, risale fino al pari.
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

// Il disegno: x in ore, y nel netto in più rispetto a oggi.
function Curva({ s }) {
  const W = 340, SX = 24, DX = 330, ALTO = 14, BASSO = 96;
  const oreMax = s.punti[s.punti.length - 1].ore;
  const nette = s.punti.map((p) => p.netto).concat(0, s.livelloPari);
  const min = Math.min(...nette), max = Math.max(...nette);
  const X = (h) => SX + (h / oreMax) * (DX - SX);
  const Y = (e) => BASSO - ((e - min) / ((max - min) || 1)) * (BASSO - ALTO);
  const tratto = (da, a) => s.punti.filter((p) => p.ore >= da - 1e-9 && p.ore <= a + 1e-9)
    .map((p) => `${X(p.ore).toFixed(1)},${Y(p.netto).toFixed(1)}`).join(' ');
  const sotto = s.xSoglia > 0;
  // Il primo punto dopo la caduta: dove comincia il tratto rosso.
  const dopo = sotto ? s.punti.find((p) => p.ore > s.xSoglia + 1e-9) : s.punti[0];
  const yPari = Y(s.livelloPari);
  const buca = `${X(sotto ? s.xSoglia : 0)},${yPari} ${tratto(dopo.ore, s.xPari)} ${X(s.xPari)},${yPari}`;
  return (
    <svg viewBox={`0 0 ${W} 128`} style={{ width: '100%', display: 'block', marginTop: '.4rem' }} role="img"
      aria-label={`Netto in più ora per ora: ${sotto ? `alla soglia, dopo ${s.oreSoglia} ore, cala di ${euroCella(s.perdita)}; ` : ''}torna in pari dopo ${s.orePari} ore`}>
      <polygon points={buca} fill="#fecaca" opacity=".7" />
      <line x1={X(sotto ? s.xSoglia : 0)} y1={yPari} x2={X(s.xPari)} y2={yPari} stroke={VERDE} strokeWidth="1.5" strokeDasharray="4 3" />
      <line x1={SX} y1="108" x2={DX} y2="108" stroke="var(--c-border)" />
      {sotto && <polyline points={tratto(0, s.xSoglia)} fill="none" stroke={ARANCIO} strokeWidth="3.5" strokeLinecap="round" />}
      {sotto && <line x1={X(s.xSoglia)} y1={yPari} x2={X(dopo.ore)} y2={Y(dopo.netto)} stroke={ROSSO} strokeWidth="2" strokeDasharray="3 3" />}
      <polyline points={tratto(dopo.ore, s.xPari)} fill="none" stroke={ROSSO} strokeWidth="3.5" strokeLinecap="round" />
      <polyline points={tratto(s.xPari, oreMax)} fill="none" stroke={VERDE} strokeWidth="3.5" strokeLinecap="round" />
      <circle cx={X(0)} cy={Y(0)} r="4.5" fill="var(--c-text)" />
      <g fontSize="13" fontWeight="700">
        {sotto && <text x={X(s.xSoglia) + 5} y={(yPari + Y(dopo.netto)) / 2 + 5} fill={ROSSO}>−{euroCella(s.perdita)}</text>}
        <text x={X(s.xPari) - 4} y={yPari - 7} fill={VERDE} textAnchor="end">torni in pari</text>
        <text x={X(0)} y={Y(0) - 9} fill="var(--c-text)" textAnchor="middle">oggi</text>
        {sotto && <text x={X(s.xSoglia)} y="124" fill={ARANCIO} textAnchor="middle">+{s.oreSoglia} h</text>}
        <text x={X(s.xPari)} y="124" fill={VERDE} textAnchor="middle">+{s.orePari} h</text>
      </g>
    </svg>
  );
}

// Ora per ora: un cursore e una riga, «con 3 h in più: −112 € netti nell'anno».
// Il disegno dice la forma, questa riga la cifra di ogni ora (10/12/2026).
// Cifre di `scalinoInOre().oraPerOra` (motore).
function OraPerOra({ righe, settimana }) {
  const [n, setN] = useState(1);
  const r = righe[Math.min(n, righe.length) - 1];
  if (!r) return null;
  const colore = r.netto > 0 ? VERDE : r.netto < 0 ? ROSSO : 'var(--c-text-2)';
  return (
    <div style={{ margin: '.5rem 0 .3rem' }}>
      <div style={{ fontSize: '.95rem' }}>
        Con <b>{r.ore} h</b> in più{settimana ? ` oltre le ${String(settimana).replace('.', ',')} della settimana` : ''}:{' '}
        <b style={{ color: colore, fontVariantNumeric: 'tabular-nums' }}>
          {r.netto > 0 ? '+' : r.netto < 0 ? '−' : ''}{euroCella(Math.abs(r.netto))}
        </b> netti nell'anno
      </div>
      <input type="range" min="1" max={righe.length} step="1" value={n}
        onChange={(e) => setN(Number(e.target.value))} aria-label="Ore in più" style={{ width: '100%' }} />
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
      {righe && <OraPerOra righe={righe} settimana={settimana} />}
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
  if (sotto && s.ancora) return <Ancora a={s.ancora} settimana={s.oreSettimana} perche={perche} righe={s.oraPerOra} />;
  return (
    <div>
      <div style={{ fontWeight: 700, fontSize: '1.05rem', margin: '.45rem 0 .5rem' }}>
        {sotto ? 'Quante ore in più puoi ancora fare?' : 'Quante ore in più per uscirne?'}
      </div>
      <div style={{ display: 'flex', gap: '.6rem' }}>
        {sotto && <Tassello colore={ARANCIO} numero={`~${s.oreSoglia} h`} testo="in più, e tieni il tratt. integrativo" />}
        <Tassello colore={VERDE} numero={`${s.orePari} h`} testo={sotto ? 'in tutto da oggi, per uscire dallo scalino' : 'da oggi, per uscire dallo scalino'} />
      </div>
      <Curva s={s} />
      {s.oraPerOra && <OraPerOra righe={s.oraPerOra} settimana={s.oreSettimana} />}
      <p className="bonus-strip-note" style={{ textAlign: 'center', margin: '.35rem 0 .2rem' }}>
        {s.oreSettimana && <>In più vuol dire oltre le {String(s.oreSettimana).replace('.', ',')} h della settimana: quelle dentro sono già nello stipendio e non cambiano la busta. </>}
        Il disegno: quanto ti resta in tasca, ora dopo ora, fino a fine anno. {perche}
      </p>
    </div>
  );
}

// Lo scalino dei 15.000 in ORE, nel riquadro del tratt. integrativo (dicembre
// 2026, mockup «D» scelto da chi mantiene il progetto). La domanda è «quante ore
// posso ancora fare?», e la risposta sono due numeri: quante ne stanno sotto la
// soglia e quante ne servono per uscire dalla buca. Sotto, il disegno del netto
// ora per ora: sale, alla soglia cade, risale fino al pari.
// Qui non si calcola niente: punti e ore sono di `scalinoInOre` (motore).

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

export default function ScalinoOre({ scalino: s, perche }) {
  const sotto = s.xSoglia > 0;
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
      <p className="bonus-strip-note" style={{ textAlign: 'center', margin: '.35rem 0 .2rem' }}>
        {s.oreSettimana && <>In più vuol dire oltre le {String(s.oreSettimana).replace('.', ',')} h della settimana: quelle dentro sono già nello stipendio e non cambiano la busta. </>}
        Il disegno: quanto ti resta in tasca, ora dopo ora, fino a fine anno. {perche}
      </p>
    </div>
  );
}

import { euroCella, numeroIt, saldoConSegno } from '../utils/formato';
import { rateDellaTrattenuta } from '../motore/restituzione';

// «Cosa vedrai nella busta di dicembre» (26/12/2026, chiesto da chi mantiene il
// progetto: «sintesi e visivo»). Le voci del conguaglio come le scrive la busta,
// una casella ciascuna col suo segno; il tratt. integrativo ripreso oltre i 60 €
// in otto rate (`rateDellaTrattenuta`), la prima qui e le altre nelle buste dopo,
// e alla fine il saldo dell'anno. La tabella delle due colonne sta sotto, chiusa.

const MESI = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov'];
const VERDE = '#059669';
const ROSSO = '#dc2626';
const segno = (x) => `${x >= 0 ? '+' : '−'}${euroCella(Math.abs(x))}`;

function Casella({ nome, valore, sotto = null }) {
  return (
    <div style={{
      flex: 1, minWidth: 0, borderRadius: 10, padding: '.35rem .45rem', color: '#fff', lineHeight: 1.15,
      background: valore >= 0 ? 'linear-gradient(180deg,#10b981,#059669)' : 'linear-gradient(180deg,#ef4444,#dc2626)',
    }}>
      <div style={{ fontSize: '.72rem', opacity: 0.92 }}>{nome}</div>
      <strong style={{ fontSize: '1rem' }}>{segno(valore)}</strong>
      {sotto && <div style={{ fontSize: '.72rem', opacity: 0.92 }}>{sotto}</div>}
    </div>
  );
}

const riga = { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' };

export default function BustaDicembre({ conguaglio, linea = false }) {
  const v = conguaglio.centrale.voci;
  // Le voci sono «quanto si paga» (positivo = trattenuta): in busta il segno si rovescia.
  const irpef = -v.irpef;
  const ti = -v.trattamentoIntegrativo;
  const indennita = -v.indennita;
  const { rate, rata } = rateDellaTrattenuta(-ti);
  const tiDicembre = rate > 1 ? -rata : ti;
  const busta = irpef + tiDicembre + indennita;
  const dopo = MESI.slice(0, rate - 1);
  return (
    <div style={{ margin: '.2rem 0 .6rem' }}>
      <div className="net-group-label">Cosa vedrai nella busta di dicembre</div>
      {linea && (
        <p className="form-hint" style={{ margin: '0 0 .35rem' }}>
          Sei sulla linea: se {ti < 0 ? 'resti sotto' : 'superi'} la soglia, la busta cambia.
        </p>
      )}
      <div style={{ display: 'flex', gap: 4, alignItems: 'stretch' }}>
        {Math.abs(irpef) >= 1 && <Casella nome="IRPEF" valore={irpef} />}
        {Math.abs(ti) >= 1 && <Casella nome="Tratt. integr." valore={tiDicembre} sotto={rate > 1 ? `1ª rata di ${rate}` : null} />}
        {Math.abs(indennita) >= 1 && <Casella nome="Indennità" valore={indennita} />}
      </div>
      <div style={{ ...riga, marginTop: '.4rem', borderTop: '1.5px solid #334155', paddingTop: '.3rem' }}>
        <strong>{busta >= 0 ? 'In più' : 'In meno'} a dicembre</strong>
        <strong style={{ fontSize: '1.15rem', color: busta >= 0 ? VERDE : ROSSO }}>{segno(busta)}</strong>
      </div>
      {dopo.length > 0 && (<>
        <div style={{ fontSize: '.8rem', color: '#475569', margin: '.5rem 0 .25rem' }}>
          Poi, da gennaio a {({ gen: 'gennaio', feb: 'febbraio', mar: 'marzo', apr: 'aprile', mag: 'maggio', giu: 'giugno', lug: 'luglio', ago: 'agosto', set: 'settembre', ott: 'ottobre', nov: 'novembre' })[dopo[dopo.length - 1]]}:
        </div>
        <div style={{ display: 'flex', gap: 3 }}>
          {dopo.map((m) => (
            <div key={m} style={{ flex: 1, textAlign: 'center', borderRadius: 6, padding: '.2rem 0', background: '#fee2e2', color: '#b91c1c', lineHeight: 1.1 }}>
              <div style={{ fontSize: '.72rem' }}>{m}</div>
              <strong style={{ fontSize: '.78rem' }}>−{numeroIt(Math.round(rata))}</strong>
            </div>
          ))}
        </div>
        <div style={{ ...riga, marginTop: '.45rem' }}>
          <strong>Alla fine, in tutto</strong>
          <strong style={{ fontSize: '1.05rem' }}>{saldoConSegno(conguaglio)}</strong>
        </div>
      </>)}
    </div>
  );
}

import CifraCheCambia from './CifraCheCambia';
import { formatCurrency } from '../motore/pay';
import { formatMinutesShort } from '../utils/formato';
import { rateiMensilita } from '../motore/mensilita';
import { mensilitaPagate } from '../motore/contratto-nel-tempo';
import { MONTH_NAMES } from '../utils/dates';

// IL NUMERO PER CUI SI APRE L'APP, nella barra agganciata in alto: segue lo
// scorrimento e c'è mentre si segna un turno. Sotto la griglia resta il
// riepilogo con le voci di busta: questa è la risposta, quello è il perché.
//
// UN SOLO LORDO del mese in tutta la schermata, quello di `lordoDelMese`. Ma
// a dicembre e a giugno il numero grande sono i soli turni (con voci fisse e
// premio), e 13ª/14ª stanno sotto, a parte, col totale della busta accanto.
// 30/11/2026: «perché mi dà già 1.193 € con una settimana di turni?» — erano
// 951 € di 13ª. Messa dentro il numero grande, una mensilità che arriva
// comunque si leggeva come paga del lavoro segnato.
// I dodici trattini sono i ratei: la 13ª non nasce a dicembre, matura un
// dodicesimo al mese (`rateiMensilita`, → check-ratei.mjs).

export default function SoldiMese({ lordo, senzaMensilita, extraMese, anno, mese, settings, oggi, minuti, chiave, titolo }) {
  const conMensilita = extraMese > 0;
  // Con un contratto che finisce arrivano insieme: allora niente trattini, che sono di una sola.
  const pagate = conMensilita ? mensilitaPagate(anno, mese, settings) : [];
  const nome = [...new Set(pagate.map((p) => (p.kind === 'tredicesima' ? '13ª' : '14ª')))].join(' e ');
  const ratei = pagate.length === 1 ? rateiMensilita(pagate[0].kind, pagate[0].competenza, settings, oggi) : null;
  const inCorso = ratei?.mesi.find((m) => m.stato === 'in corso');
  const restano = ratei?.mesi.filter((m) => m.stato === 'in corso' || m.stato === 'da maturare').length ?? 0;
  const primoMaturato = ratei?.mesi.find((m) => m.stato === 'maturato');
  const ultimoMaturato = ratei ? [...ratei.mesi].reverse().find((m) => m.stato === 'maturato') : null;
  const periodo = primoMaturato && (primoMaturato === ultimoMaturato
    ? MONTH_NAMES[primoMaturato.mese] : `${MONTH_NAMES[primoMaturato.mese]}–${MONTH_NAMES[ultimoMaturato.mese]}`);

  const MESE_INTERO = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
  const prossimo = ratei?.mesi.find((m) => m.stato === 'in corso' || m.stato === 'da maturare');
  let riga = '';
  if (ratei) {
    if (!prossimo) riga = 'un dodicesimo per ogni mese in forza: già maturata tutta';
    else {
      const dopo = inCorso ? `${MESE_INTERO[inCorso.mese]} matura dal 15° giorno in forza`
        : `${restano === 1 ? MESE_INTERO[prossimo.mese] : `da ${MESE_INTERO[prossimo.mese]}`} ancora da maturare`;
      riga = `un dodicesimo per mese: ${periodo ? `${periodo} maturati, ` : ''}${dopo}`;
    }
  }

  return (
    <div className={`cal-header-soldi${conMensilita ? ' cal-header-soldi--mensilita' : ''}`}>
      <div className="cal-header-soldi-riga">
        <CifraCheCambia className="cal-header-soldi-val" valore={conMensilita ? senzaMensilita : lordo} chiave={chiave} segnale={minuti}
          title={`${formatCurrency(lordo)} lordi in ${titolo}`} />
        <span className="cal-header-soldi-ore">{formatMinutesShort(minuti)}</span>
        <span className="cal-header-soldi-eti">{conMensilita ? `lordo senza ${nome}` : 'lordo stimato'}</span>
      </div>
      {conMensilita && (
        <div className="soldi-mensilita">
          <div className="soldi-mensilita-testa">
            <span>+ <b>{nome} {formatCurrency(extraMese)}</b> in questa busta</span>
            <span>in tutto <b>{formatCurrency(lordo)}</b></span>
          </div>
          {ratei && <div className="soldi-ratei" aria-hidden="true">
            {ratei.mesi.map((m) => (
              <span key={`${m.anno}-${m.mese}`} className={`soldi-rateo soldi-rateo--${m.stato.replace(' ', '-')}`}
                title={`${MONTH_NAMES[m.mese]} ${m.anno}: ${m.stato}`} />
            ))}
          </div>}
          <div className="soldi-mensilita-nota">{riga || 'i dodicesimi maturati, con l\'ultima busta'}</div>
        </div>
      )}
    </div>
  );
}

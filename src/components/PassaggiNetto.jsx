// I passaggi dal lordo al netto del mese: tre passi, e a richiesta la busta voce per voce.
// Riceve i numeri del motore (`useMonthlyNet` in CalendarView), non ne rifà nessuno.
// Staccato da CalendarView.jsx il 29/11/2026: era la metà del riquadro del netto.

import Icona from './Icona';
import { formatCurrency } from '../motore/pay';
import { fmtPct, formatMinutesShort } from '../utils/formato';

// Da dove arriva il reddito annuo di riferimento, per dirlo all'utente.
const PROJECTION_LABEL = {
  // 'previsione' è il caso normale; gli altri tre rispondono a domande diverse (projectAnnualIncome).
  previsione: 'da quanto hai segnato più i mesi che restano',
  contratto: 'da contratto',
  maturato: 'dal maturato annualizzato',
  manuale: 'inserita a mano',
};

const fmt0 = (n) => formatCurrency(n);

/**
 * @param {{ aperto: boolean, showNetBusta: boolean, setShowNetBusta: Function, netVisto: any, netMonth: any,
 *   counted: Array<any>, assenze: any, totalMins: number, vociOltreTurni: Array<any>, proiezioneParziale: boolean,
 *   year: number, mesiConTurni: number, mesiTrascorsi: number, addizionaliPct: any, netBasis: number, netProjection: any }} p
 */
export default function PassaggiNetto({
  aperto, showNetBusta, setShowNetBusta, netVisto, netMonth, counted, assenze, totalMins, vociOltreTurni,
  proiezioneParziale, year, mesiConTurni, mesiTrascorsi, addizionaliPct, netBasis, netProjection,
}) {
  return (
    <>
    {/* TRE PASSI prima, la busta voce per voce dopo, a richiesta. Il
        dettaglio completo non sparisce: è quello che serve a chi
        confronta con il cedolino, ma non deve essere la prima cosa. */}
    {aperto && (
      <div className="net-passi">
        <div className="net-passo">
          <span className="net-passo-nome">
            1. Turni
            <span className="net-passo-sotto">
              {counted.length - assenze.giorni} {counted.length - assenze.giorni === 1 ? 'turno' : 'turni'}, {formatMinutesShort(totalMins - assenze.minuti)}
              {assenze.giorni > 0 && `, ${assenze.dettaglioGiorni}`}
              {vociOltreTurni.length > 0 && ' e voci fisse'}
            </span>
          </span>
          <span className="net-passo-cifra">{fmt0(netVisto.gross)}</span>
        </div>
        <div className="net-passo">
          <span className="net-passo-nome">
            2. Trattenute
            <span className="net-passo-sotto">contributi INPS e tasse</span>
          </span>
          <span className="net-passo-cifra">−{fmt0(netVisto.trattenute)}</span>
        </div>
        {netVisto.bonus > 0 || netVisto.tfr > 0 ? (
          <div className="net-passo net-passo--piu">
            <span className="net-passo-nome">
              3. In più in busta
              <span className="net-passo-sotto">
                {[
                  netVisto.trattamentoIntegrativo > 0 && 'tratt. integrativo',
                  netVisto.bonusCuneo > 0 && 'indennità L. 207/24',
                  netVisto.tfr > 0 && 'anticipo TFR',
                ].filter(Boolean).join(', ')}
              </span>
            </span>
            <span className="net-passo-cifra">
              +{fmt0(netVisto.bonus + netVisto.tfr)}
            </span>
          </div>
        ) : null}
        <div className="net-passo net-passo--totale">
          <span className="net-passo-nome">Netto stimato</span>
          <span className="net-passo-cifra">{fmt0(netVisto.net)}</span>
        </div>
        {proiezioneParziale && !showNetBusta && (
          <div className="net-subnote net-subnote--warn">
            <Icona nome="avviso" /> Nel {year} hai turni in {mesiConTurni} mes{mesiConTurni === 1 ? 'e' : 'i'} su{' '}
            {mesiTrascorsi}: i mesi vuoti contano zero e possono cambiare questi numeri.
          </div>
        )}
        <button
          type="button"
          className="net-toggle"
          onClick={() => setShowNetBusta(v => !v)}
          aria-expanded={showNetBusta}
        >
          {showNetBusta ? 'Nascondi le voci ▲' : 'Voce per voce, come in busta ▼'}
        </button>
      </div>
    )}

    {aperto && showNetBusta && (
      <div className="net-detail">
        {/* Stile busta paga: un solo lordo in cima */}
        <div className="net-line net-line--head">
          <span>Lordo del mese</span><span>{fmt0(netVisto.gross)}</span>
        </div>

        <div className="net-group-label">Trattenute</div>
        {netVisto.contributiRighe.map(r => (
          <div className="net-line net-line--ded" key={r.label}>
            <span>{r.label}{r.pct != null && ` (${fmtPct(r.pct)}%)`}</span>
            <span>−{fmt0(r.importo)}</span>
          </div>
        ))}
        <div className="net-line net-line--info">
          <span>Imponibile fiscale</span><span>{fmt0(netVisto.imponibile)}</span>
        </div>
        {netVisto.imponibileExtra > 0 && (
          <div className="net-subnote">
            di cui {fmt0(netVisto.imponibileExtra)} di mensilità aggiuntiva, tassata a parte
            (aliquota {(netVisto.irpefExtra / netVisto.imponibileExtra * 100).toFixed(0)}%, senza detrazioni)
          </div>
        )}

        {/* IRPEF come in busta paga: lorda, detrazioni, netta */}
        <div className="net-irpef-label">IRPEF</div>
        <div className="net-line net-line--calc">
          <span>Lorda ({netVisto.imponibile > 0 ? (netVisto.irpefLorda / netVisto.imponibile * 100).toFixed(0) : 0}% dell'imponibile)</span>
          <span>{fmt0(netVisto.irpefLorda)}</span>
        </div>
        {/* Si mostra la quota CAPIENTE: quando la detrazione supera
            l'imposta il conto resta giusto lo stesso, ma «157 − 161 = 0»
            si legge come uno sbaglio. In busta compare la parte capiente. */}
        <div className="net-line net-line--calc">
          <span>− Detrazioni lavoro dip.</span><span className="pos">−{fmt0(netVisto.detrazioniApplicate)}</span>
        </div>
        {netVisto.detrazioni - netVisto.detrazioniApplicate > 0.5 && (
          <div className="net-subnote">
            ne spetterebbero {fmt0(netVisto.detrazioni)}, ma l'imposta del mese è più
            bassa: la parte eccedente non si recupera qui
          </div>
        )}
        <div className="net-line net-line--calc net-line--calc-strong">
          <span>= Netta (trattenuta)</span><span>−{fmt0(netVisto.irpefNetta)}</span>
        </div>

        {(netVisto.addRegionale + netVisto.addComunale) > 0 && (
          <div className="net-line net-line--ded">
            <span className="tooltip-wrap">
              <button type="button" className="linklike" aria-describedby="net-tip-add">Addizionali reg./com.</button>
              <span className="tooltip-bubble" role="tooltip" id="net-tip-add">
                Tasse locali (regione e comune) calcolate sul reddito imponibile,
                trattenute ogni mese in busta.
              </span>
              {' '}({addizionaliPct}%)
            </span>
            <span>−{fmt0(netVisto.addRegionale + netVisto.addComunale)}</span>
          </div>
        )}
        {netVisto.trattenuteFisse > 0 && (
          <div className="net-line net-line--ded">
            <span>Trattenute fisse</span>
            <span>−{fmt0(netVisto.trattenuteFisse)}</span>
          </div>
        )}
        <div className="net-line net-line--subtotal">
          <span>Totale trattenute ({(netVisto.trattenute / netVisto.gross * 100).toFixed(1)}%)</span>
          <span>−{fmt0(netVisto.trattenute)}</span>
        </div>

        {/* Competenze aggiuntive (quote mensili) */}
        {(netVisto.bonus > 0 || netVisto.tfr > 0) && (
          <>
            <div className="net-group-label">Competenze in busta (a parte)</div>
            {netVisto.trattamentoIntegrativo > 0 && (
              <div className="net-line net-line--bonus">
                <span className="tooltip-wrap">
                  <button type="button" className="linklike" aria-describedby="net-tip-ti">Trattamento integrativo</button>
                  <span className="tooltip-bubble" role="tooltip" id="net-tip-ti">
                    Ex bonus Renzi: spetta con un reddito imponibile fino a 28.000
                    €/anno, se l'imposta dovuta supera le detrazioni.
                  </span>
                  {' '}(quota mese)
                </span>
                <span>+{fmt0(netVisto.trattamentoIntegrativo)}</span>
              </div>
            )}
            {netVisto.bonusCuneo > 0 && (
              <div className="net-line net-line--bonus">
                <span className="tooltip-wrap">
                  <button type="button" className="linklike" aria-describedby="net-tip-cuneo">Indennità 207/2024</button>
                  <span className="tooltip-bubble" role="tooltip" id="net-tip-cuneo">
                    Sconto sui contributi (legge di bilancio 2025) per redditi fino
                    a 40.000 €/anno: aumenta il netto senza toccare il lordo.
                  </span>
                  {' '}({(netVisto.cuneoPct * 100).toFixed(1).replace('.', ',')}% dell'imponibile)
                </span>
                <span>+{fmt0(netVisto.bonusCuneo)}</span>
              </div>
            )}
            {netVisto.tfr > 0 && (
              <>
                <div className="net-line net-line--bonus"><span>Anticipo TFR (quota mese)</span><span>+{fmt0(netVisto.tfr)}</span></div>
                <div className="net-subnote">
                  lordo {fmt0(netVisto.tfrLordo)} − imposta separata ~{(netVisto.aliqTfr * 100).toFixed(0)}% {fmt0(netVisto.tfrImposta)}
                </div>
              </>
            )}
          </>
        )}

        {/* La regola del mese (la stima dell'anno) non sta più qui: ha la sua
            riga nel riquadro del netto e il suo popup, «perché?». */}
        <div className="net-subnote">
          Sull'anno, la stima è {fmt0(netBasis)} € lordi ({PROJECTION_LABEL[netProjection.source]}):
          serve per il bonus e per la stima di dicembre qui sotto, non per questo netto.
          Puoi correggerla in Impostazioni.
        </div>
        {/* Proiezione costruita su pochi mesi di turni: i mesi dell'anno
            senza turni inseriti contano come ZERO e schiacciano la stima
            verso il basso. È il modo più facile di farsi negare il
            trattamento integrativo per una finta incapienza, quindi va
            detto qui, accanto al numero che lo causa. */}
        {proiezioneParziale && (
          <div className="net-subnote net-subnote--warn">
            <Icona nome="avviso" /> La stima usa solo i turni inseriti, e nel {year} ne hai in {mesiConTurni}{' '}
            mes{mesiConTurni === 1 ? 'e' : 'i'} su {mesiTrascorsi}: i mesi vuoti contano come
            zero e abbassano il reddito annuo stimato. Se hai lavorato anche prima, in
            Impostazioni metti il <strong>reddito annuo previsto</strong> o il{' '}
            <strong>montante già maturato</strong> — da quel numero dipendono detrazioni,
            trattamento integrativo e indennità.
          </div>
        )}

        <div className="net-line net-line--total"><span>Netto del mese</span><span>{fmt0(netVisto.net)}</span></div>
        <p className="net-disclaimer">
          Stima indicativa (fiscalità 2026). Le trattenute sono quelle vere della busta paga
          (contributi + IRPEF netta + addizionali). Il trattamento integrativo (€1.200/anno)
          è rapportato ai giorni del mese (÷365); l'Indennità 207/2024 è la percentuale di
          fascia sull'imponibile del mese.
          {netMonth.tfr > 0 && ` L'anticipo TFR è ~6,91% del lordo, tassato a parte (tassazione separata ~${(netMonth.aliqTfr * 100).toFixed(0)}%, stima).`}
          {' '}Non sostituisce la busta paga né il conguaglio.
        </p>
      </div>
    )}
    </>
  );
}

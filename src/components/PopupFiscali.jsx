// I tre popup fiscali del calendario: perché ogni mese è diverso, il conguaglio di dicembre, come
// funziona il trattamento integrativo. Stanno qui perché CalendarView non può più crescere
// (check-dimensioni.mjs). Qui non si calcola NIENTE: ogni cifra arriva dal calendario, che la
// prende dal motore.

import { useRef } from 'react';
import useModalDismiss from '../hooks/useModalDismiss';
import { numeroIt, euroCella, saldoConSegno } from '../utils/formato';
import { tiMontanteNoto, irpefMontanteNota, righeDiDicembre } from '../motore/conguaglio';
import { SOGLIA_RATEIZZAZIONE, POSIZIONE } from '../motore/restituzione';
import GraficoMesi from './GraficoMesi';

// La cornice comune: velo, Esc, fuoco dentro, «Ho capito». Ognuno dei tre la
// ripeteva uguale.
function Finestra({ titolo, onChiudi, children }) {
  const ref = useRef(null);
  useModalDismiss(ref, onChiudi, true);
  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onChiudi()}>
      <div ref={ref} className="modal" role="dialog" aria-modal="true" aria-label={titolo}>
        <div className="modal-header">
          <h2 className="modal-title">{titolo}</h2>
        </div>
        <div className="modal-form conti-bonus">
          {children}
          <div className="modal-footer">
            <button type="button" className="btn btn-primary" onClick={onChiudi}>
              Ho capito
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// PERCHÉ OGNI MESE È DIVERSO: la detrazione cambia di mese in mese perché ogni
// mese il datore rifà la stima dell'anno (`lordoPresuntoAnno()`). Disegnata in
// `GraficoMesi.jsx`, dal mockup approvato a novembre 2026. Verificata su buste
// Zucchetti (check-ti-mensile.mjs, check-mese-per-mese.mjs): lo si dice, senza
// promettere che ogni programma paghe faccia uguale.
export function PopupMese({
  anno, mese, allShifts, settings, payMap, oggi, conguaglio, forchettaScritta, onChiudi, onApriConguaglio,
}) {
  return (
    <Finestra titolo="Perché ogni mese è diverso" onChiudi={onChiudi}>
      <p className="form-hint">
        Ogni mese il datore <strong>stima il tuo anno</strong>: sopra i 15.000 ti dà{' '}
        <strong>più detrazione</strong> e niente tratt. integrativo, sotto il contrario.
      </p>
      <GraficoMesi anno={anno} meseIniziale={mese} allShifts={allShifts} settings={settings} payMap={payMap} oggi={oggi} />
      {/* DICEMBRE: le stime dei mesi non sono cosa fatta. Il saldo è quello
          del conguaglio (`stimaConguaglio`), non un conto rifatto qui. */}
      <p className="form-hint" style={{ marginTop: 6 }}>
        Regola delle buste Zucchetti. A dicembre il datore rifà il conto sull&apos;anno vero
        {conguaglio && <>: {forchettaScritta}</>}.{' '}
        {conguaglio && <button type="button" className="linklike" onClick={() => { onApriConguaglio(); }}>vedi il conguaglio</button>}
      </p>
    </Finestra>
  );
}

// IL CONGUAGLIO, per chi tocca «perché?». Tre registri, mai mescolati:
// il meccanismo all'indicativo, la cifra come forchetta, quello che
// l'app non sa accanto. Una frase per riga: deve stare in uno schermo.
export function PopupConguaglio({
  conguaglio, forchettaScritta, perchéConguaglio, settings, busteBozza, setBusteBozza, salvaBuste, finoA, onChiudi,
}) {
  return (
    <Finestra titolo="Il conguaglio di dicembre" onChiudi={onChiudi}>
      <p className="form-hint">
        A dicembre il datore ricalcola sull&apos;anno e sistema la differenza
        con le buste, non è una perdita. Di questo passo: <strong>{forchettaScritta}</strong>.
      </p>
      {/* LE DUE COLONNE da cui nasce ogni voce. «IRPEF −317 €» da solo
          non si capiva: di cosa è la differenza? Qui si legge. Le
          intestazioni ripetono le parole della frase sopra: «conto
          finale» si leggeva come «quello che pago a fine anno», che è
          invece la terza colonna. E mai «bonus» da solo: per chi ha un
          premio in busta, il bonus è quello. */}
      <table className="conguaglio-tabella">
        <thead>
          <tr><th /><th>Nelle {conguaglio.busteAnno} buste</th><th>Ricalcolato</th><th>A dicembre</th></tr>
        </thead>
        <tbody>
          {[['IRPEF', 'irpef', 1], ['Tratt. integrativo', 'trattamentoIntegrativo', -1],
            ['Indennità L. 207/24', 'indennita', -1]]
            .map(([nome, k, verso]) => ({ nome, k, verso, d: conguaglio.centrale.dettaglio[k], v: -conguaglio.centrale.voci[k] }))
            .filter(({ d, v }) => Math.abs(v) >= 1 || d.mesi >= 1)
            .map(({ nome, k, d, v }) => (
              <tr key={k}>
                <td>{nome}</td>
                <td>{euroCella(d.mesi)}</td>
                <td>{euroCella(d.anno)}</td>
                <td><strong>{Math.abs(v) < 1 ? '0 €' : `${v > 0 ? '+' : '−'}${euroCella(Math.abs(v))}`}</strong></td>
              </tr>
            ))}
          <tr className="conguaglio-tabella-saldo">
            <td colSpan={3}>
              Saldo: {conguaglio.centrale.saldo > 0 ? 'te li riprendono' : 'te li ridanno'}
            </td>
            <td><strong>{conguaglio.centrale.saldo > 0 ? '−' : '+'}{euroCella(Math.abs(conguaglio.centrale.saldo))}</strong></td>
          </tr>
        </tbody>
      </table>
      {perchéConguaglio && <p className="form-hint">{perchéConguaglio}</p>}
      {conguaglio.centrale.voci.trattamentoIntegrativo > SOGLIA_RATEIZZAZIONE && (
        <p className="form-hint">La trattenuta del tratt. integrativo, oltre i 60 €, si paga a rate.</p>
      )}
      {/* LE CIFRE VERE, dove il modello non può saperle: i mesi del
          montante li conosce solo come totale. Facoltative, dentro il
          popup e mai altrove — chi non le scrive ha la stima. Stanno
          sulla stessa busta da cui viene il montante: «IRPEF pagata»
          fra i progressivi, il trattamento integrativo sommando le
          voci del mese. */}
      {conguaglio.meseMontante >= 0 && <div className="conguaglio-buste">{[
        ['irpefPagataMontante', `IRPEF pagata ${finoA(conguaglio.meseMontante)}`, irpefMontanteNota, conguaglio.centrale.irpefMesi],
        ['tiAccreditatoMontante', `Tratt. integrativo ${finoA(conguaglio.meseMontante)}`, tiMontanteNoto, conguaglio.centrale.tiMesi],
      ].map(([chiave, etichetta, noto, perMese]) => (
        <label key={chiave} className="bonus-cifre conguaglio-ti">
          <span>{etichetta}</span>
          <span className="conguaglio-ti-campo">
            <input
              type="number" inputMode="decimal" min="0" step="any"
              value={busteBozza[chiave] ?? (noto(settings) ?? '')}
              placeholder={numeroIt(Math.round(perMese
                .slice(0, conguaglio.meseMontante + 1).reduce((t, v) => t + v, 0)))}
              onChange={(e) => setBusteBozza((bz) => ({ ...bz, [chiave]: e.target.value }))}
              onBlur={() => salvaBuste(chiave)}
              onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
            /> €
          </span>
        </label>
      ))}</div>}
      <p className="form-hint">
        {conguaglio.meseMontante < 0
          ? 'Non sappiamo quanto ti hanno accreditato davvero, altri redditi, figli e spese.'
          : 'Non sappiamo altri redditi, figli e spese.'}
        {conguaglio.mesiVuoti > 0 && ` ${conguaglio.mesiVuoti} ${conguaglio.mesiVuoti === 1 ? 'mese senza turni conta' : 'mesi senza turni contano'} come non lavorat${conguaglio.mesiVuoti === 1 ? 'o' : 'i'}.`}
        {' '}Più datori: col 730, l&apos;estate dopo.
      </p>
    </Finestra>
  );
}

// I CONTI DELLA SOGLIA, per chi tocca «perché?». «Meno tasse e altre voci» non si scompone in
// detrazione e indennità 207/2024: basta la somma, che esce dal motore (`costoSoglia`).
export function PopupSoglia({
  erogato, alTuoLordo, proiezione, costo, tabellaSoglia, posizione, mancaPareggio, onChiudi, conguaglio = null,
}) {
  // OLTRE LA SOGLIA PRIMA LA BUSTA, POI L'ANNO (22/12/2026, chi mantiene il progetto): in testa
  // le stesse righe e lo stesso saldo del riquadro, cioè cosa ci si ritrova a dicembre; sotto,
  // detto come un'altra domanda, il conto dell'anno («ma in totale ci guadagni») e il perché.
  // Prima c'era solo l'anno, «ci guadagni +33 €» accanto a «−30–40 €»: sembravano in contraddizione.
  const dicembre = alTuoLordo ? righeDiDicembre(conguaglio?.centrale) : null;
  return (
    <Finestra titolo="Come funziona il tratt. integrativo" onChiudi={onChiudi}>
      <p className="form-hint">
        Spetta fino a ~{euroCella(costo.tetto)} lordi l'anno (15.000 € di reddito){dicembre ? '.' : <>: se li superi, a dicembre il datore si riprende
        tutto, {euroCella(erogato)} finora, ma la detrazione sale e le tasse calano quasi altrettanto.</>}
      </p>
      {/* La tabella è un'ALTRA grandezza rispetto alla cifra qui sopra:
          quella è cassa, questa è il saldo di un anno intero. Senza
          questa riga i due numeri sembrano lo stesso conto fatto male.
          Le righe stanno in un blocco loro per stringere gli spazi:
          il popup deve stare in uno schermo senza scorrere. */}
      {/* AL TUO LORDO, non nel punto peggiore. Chi è sotto la soglia
          vede cosa succederebbe superandola di poco (`costoSoglia`); chi
          è già dentro la fascia o oltre vede il SUO anno contro
          fermarsi al tetto (`confrontoConSoglia`): «−129 €» e «non
          perdi niente» nello stesso popup si contraddicevano, perché
          il primo era il caso peggiore e il secondo era lui.
          L'intestazione dice RISPETTO A COSA. */}
      {dicembre && (<>
        <div className="net-group-label">Nella busta di dicembre, di questo passo</div>
        <div className="conti-bonus-righe">
          <div className="bonus-cifre"><span>Tratt. integrativo ripreso</span><strong>−{euroCella(dicembre.ripreso)}</strong></div>
          <div className="bonus-cifre"><span>Tasse trattenute in più, rese</span><strong>+{euroCella(dicembre.reso)}</strong></div>
          <div className="bonus-cifre bonus-cifre--totale"><span><strong>Saldo</strong></span><strong>{saldoConSegno(conguaglio)}</strong></div>
        </div>
      </>)}
      <>
        <div className="net-group-label">
          {dicembre ? `Ma sull'anno intero, a ${euroCella(proiezione)} invece di fermarti a ${euroCella(costo.tetto)}`
            : alTuoLordo
            ? `A ${euroCella(proiezione)}, rispetto a fermarti a ${euroCella(costo.tetto)}`
            : 'Se superassi i 15.000 di poco, in un anno'}
        </div>
        <div className="conti-bonus-righe">
          <div className="bonus-cifre">
            <span>Tratt. integrativo perso</span>
            <strong>{euroCella(tabellaSoglia.bonus)}</strong>
          </div>
          <div className="bonus-cifre">
            <span title={`detrazione ${numeroIt(tabellaSoglia.detrazioneSopra)} invece di ${numeroIt(tabellaSoglia.detrazioneSotto)}`}>
              Meno IRPEF (detrazione {numeroIt(tabellaSoglia.detrazioneSopra)})</span>
            <strong>+{euroCella(tabellaSoglia.tasse)}</strong>
          </div>
          {/* Il nome che la voce ha IN BUSTA («Indennit L.207/24» sui
              cedolini letti): «sconto sui contributi» spiegava cos'è ma
              non si poteva cercare sul cedolino, che è ciò che uno fa. */}
          <div className="bonus-cifre">
            <span>Indennità L. 207/24, che cala</span>
            <strong>{euroCella(tabellaSoglia.indennita)}</strong>
          </div>
          {alTuoLordo && (
            <div className="bonus-cifre">
              <span>Lavoro in più, netto di contributi</span>
              <strong>+{euroCella(tabellaSoglia.lavoro)}</strong>
            </div>
          )}
          <div className="bonus-cifre bonus-cifre--totale">
            <span><strong>{tabellaSoglia.totale >= 0 ? 'Ci guadagni' : 'Ci perdi'}</strong></span>
            <strong>{tabellaSoglia.totale > 0 ? '+' : ''}{euroCella(tabellaSoglia.totale)}</strong>
          </div>
        </div>
        {dicembre && (
          <p className="form-hint">
            Le ore in più si pagano con la paga, come voci normali della busta; il saldo di dicembre
            sistema solo tratt. integrativo e tasse già passati per le buste dell'anno.
          </p>
        )}
      </>
      {/* LA FASCIA MORTA, non la curva: la domanda vera è «mi conviene
          lavorare di più?». Solo a chi può ancora finirci dentro o ci
          sta; a chi è oltre la tabella sopra ha già risposto. */}
      {costo.larghezzaBuca > 0 && posizione !== POSIZIONE.OLTRE && (
        <p className="form-hint">
          {posizione === POSIZIONE.SOTTO ? (<>
            Solo in una fascia di lordo annuo: da {euroCella(costo.tetto)} perdi{' '}
            {euroCella(costo.perditaMax)}, poi risali e a {euroCella(costo.pareggio)} sei come
            prima. <strong>Tu, di questo passo ({euroCella(proiezione)}), sei sotto.</strong>
          </>) : (<>
            Sei nella fascia fino a {euroCella(costo.pareggio)} dove guadagnare di più non
            conviene: <strong>per tornare in pari mancano circa {euroCella(mancaPareggio)} lordi.</strong>
          </>)}
        </p>
      )}
      <p className="form-hint form-hint--warn">
        L'app vede un solo datore: con due, la trattenuta è più alta di così.
      </p>
    </Finestra>
  );
}

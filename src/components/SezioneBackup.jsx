import { useState, useRef } from 'react';
import { esportaBackup, leggiBackup, applicaBackup, contaTurniSalvati } from '../services/backup';
import { giornoDelBackup } from '../utils/backup-contenuto';
import { ESITO } from '../services/export';
import { elencoOrariDaCorreggere, applicaCorrezioneOrari } from '../services/correzioni';
import EliminaDati from './EliminaDati';
import { registraBackup } from '../utils/promemoria-backup';
import Icona from './Icona';

// Backup, ripristino e correzione degli orari a :50: le sezioni di Impostazioni che non
// passano dal modulo (non c'è niente da «Salvare») e scrivono il localStorage da sé.
export default function SezioneBackup({ datiInMemoria = null }) {
  // Backup: stato locale alla sezione, non passa da onSave. I turni contati sono quelli in memoria.
  const [backupBusy, setBackupBusy] = useState(false);
  const [backupMsg, setBackupMsg] = useState(null);
  // Il backup in chiaro, mostrato SOLO quando la consegna non è verificabile:
  // è la via di riserva, non un'opzione da tenere sempre a schermo.
  const [backupTesto, setBackupTesto] = useState(null);
  // Il backup LETTO ma non ancora applicato: finché sta qui non è stato scritto niente, e
  // permette di mostrare le due cifre a confronto.
  const [daRipristinare, setDaRipristinare] = useState(null);
  const backupInputRef = useRef(null);
  const [turniSulDisco] = useState(contaTurniSalvati);
  const turniSalvati = datiInMemoria?.turni ? Object.keys(datiInMemoria.turni).length : turniSulDisco;
  // Turni con l'orario a :50 da correggere: letti una volta sola all'apertura,
  // come turniSalvati. Lista vuota = il blocco non compare proprio.
  const [daCorreggere] = useState(elencoOrariDaCorreggere);

  // Le parole seguono quello che è successo DAVVERO: «Backup creato» solo se il file è stato
  // scritto sotto i nostri occhi.
  async function handleEsportaBackup() {
    setBackupBusy(true);
    setBackupMsg(null);
    setBackupTesto(null);
    try {
      const { turni, contenuto, esito, testo } = await esportaBackup(datiInMemoria);
      // Anche il download non verificabile conta: lo si dice e si offre il testo, ma
      // contarlo come mancato farebbe tornare il promemoria a chi il file ce l'ha.
      if (esito !== ESITO.ANNULLATO) registraBackup(contenuto);

      if (esito === ESITO.SALVATO) {
        setBackupMsg({ testo: `Backup salvato: ${turni} turni.` });
      } else if (esito === ESITO.ANNULLATO) {
        setBackupMsg({ testo: 'Backup annullato: non è stato salvato nessun file.' });
      } else {
        // NON_VERIFICABILE: il download è partito ma il browser non dice se è arrivato. Si chiede
        // di guardare e si offre la seconda via.
        setBackupMsg({
          attenzione: true,
          testo: `Backup di ${turni} turni avviato. Controlla che il file sia davvero fra i download: alcuni browser (Safari in modalità app, quelli dentro Instagram o Facebook) li bloccano senza dirlo. Se non lo trovi, copia il testo qui sotto e incollalo in una nota o in una mail.`,
        });
        setBackupTesto(testo);
      }
    } catch (err) {
      setBackupMsg({ errore: true, testo: err.message || 'Impossibile creare il backup.' });
    } finally {
      setBackupBusy(false);
    }
  }

  async function copiaBackup() {
    try {
      await navigator.clipboard.writeText(backupTesto);
      setBackupMsg({ testo: 'Backup copiato: incollalo subito da qualche parte.' });
    } catch {
      // Gli appunti possono essere negati: il riquadro di testo resta visibile e selezionabile.
      setBackupMsg({ attenzione: true, testo: 'Non riesco a copiare da solo: seleziona il testo qui sotto e copialo a mano.' });
    }
  }

  // IL RIPRISTINO IN DUE TEMPI: il file si legge SENZA scrivere niente (`leggiBackup`) e lo
  // stesso tocco di prima serve a decidere sapendo (due cifre a confronto, data del backup,
  // voci illeggibili). Accanto, la copia dei dati attuali da portare via: dopo il ripristino
  // l'app si ricarica e non c'è annulla.
  async function handleImportaBackup(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setBackupBusy(true);
    setBackupMsg(null);
    setDaRipristinare(null);
    try {
      const letto = await leggiBackup(file);
      setDaRipristinare({ ...letto, nomeFile: file.name });
    } catch (err) {
      setBackupMsg({ errore: true, testo: err.message || 'Ripristino non riuscito.' });
    } finally {
      setBackupBusy(false);
    }
  }

  function confermaRipristino() {
    setBackupBusy(true);
    setBackupMsg(null);
    try {
      const { turni, scartati } = applicaBackup(daRipristinare);
      registraBackup({ turni: daRipristinare.turniBuoni, impostazioni: daRipristinare.dati.impostazioni }, daRipristinare.dati.esportatoIl); // vengono da un backup
      setDaRipristinare(null);
      const coda = scartati.length
        ? ` ${scartati.length} vo${scartati.length === 1 ? 'ce non è stata' : 'ci non sono state'} ripristinat${scartati.length === 1 ? 'a' : 'e'}: nel file non erano leggibili.`
        : '';
      setBackupMsg({ attenzione: scartati.length > 0, testo: `Ripristinati ${turni} turni.${coda} Ricarico l'app…` });
      // Gli hook useLocalStorage leggono solo all'inizializzazione: serve il reload.
      setTimeout(() => window.location.reload(), scartati.length ? 3000 : 800);
    } catch (err) {
      setBackupMsg({ errore: true, testo: err.message || 'Ripristino non riuscito.' });
      setBackupBusy(false);
    }
  }

  // «Portami via quelli di adesso»: passa dalla stessa strada dell'esportazione, quindi
  // eredita ESITO e non promette un file che nessuno ha visto arrivare.
  async function salvaPrimaDiSostituire() {
    setBackupBusy(true);
    try {
      const { turni, esito, testo } = await esportaBackup(datiInMemoria);
      if (esito === ESITO.SALVATO) {
        setBackupMsg({ testo: `Dati attuali messi al sicuro: ${turni} turni.` });
      } else if (esito === ESITO.ANNULLATO) {
        setBackupMsg({ testo: 'Nessun file salvato.' });
      } else {
        setBackupMsg({ attenzione: true, testo: `Copia di ${turni} turni avviata: controlla che il file sia fra i download prima di sostituire. Se non lo trovi, copia il testo qui sotto.` });
        setBackupTesto(testo);
      }
    } catch (err) {
      setBackupMsg({ errore: true, testo: err.message || 'Impossibile creare la copia.' });
    } finally {
      setBackupBusy(false);
    }
  }

  function handleCorreggiOrari() {
    const conferma = window.confirm(
      `Vengono corretti ${daCorreggere.length} turni, portando i minuti da :50 a :30. Continuare?`
    );
    if (!conferma) return;
    setBackupBusy(true);
    setBackupMsg(null);
    try {
      const corretti = applicaCorrezioneOrari();
      setBackupMsg({ testo: `Corretti ${corretti} turni. Ricarico l'app…` });
      // Come per il ripristino: useLocalStorage legge solo all'inizializzazione.
      setTimeout(() => window.location.reload(), 800);
    } catch (err) {
      setBackupMsg({ errore: true, testo: err.message || 'Correzione non riuscita.' });
      setBackupBusy(false);
    }
  }
  return (
    <>
          {/* Backup e ripristino: i dati vivono solo in localStorage */}
          <details className="settings-section">
            <summary className="settings-section-title"><Icona nome="salva" /> Backup e ripristino</summary>
            <p className="settings-section-desc">
              Turni e impostazioni esistono <strong>solo su questo telefono</strong>: non c'è nessun
              account e nessuna copia altrove. Esporta un backup prima di cambiare telefono,
              reinstallare l'app o aggiornarla da una fonte diversa — in quei casi Android cancella
              i dati e senza backup non si recuperano.
            </p>

            <div className="backup-row">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleEsportaBackup}
                disabled={backupBusy}
              >
                ⬇️ Esporta backup
              </button>
              <span className="form-hint">
                {turniSalvati === 0
                  ? 'Nessun turno da salvare'
                  : `${turniSalvati} turn${turniSalvati === 1 ? 'o' : 'i'} + impostazioni`}
              </span>
            </div>

            <div className="backup-row">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => backupInputRef.current?.click()}
                disabled={backupBusy}
              >
                ⬆️ Ripristina da file
              </button>
              <span className="form-hint">Sostituisce tutti i dati attuali</span>
            </div>
            <EliminaDati onEsporta={handleEsportaBackup} turniSalvati={turniSalvati} />

            <input
              ref={backupInputRef}
              type="file"
              accept="application/json,.json"
              hidden
              onChange={handleImportaBackup}
            />

            {/* Il file è stato letto, ma non ancora scritto da nessuna parte.
                Le due cifre stanno una sopra l'altra perché la domanda vera è
                quella: cosa entra, e cosa va via. */}
            {daRipristinare && (
              <div className="ripristino-riepilogo" role="group" aria-label="Conferma ripristino">
                <p className="ripristino-file">
                  {daRipristinare.nomeFile}
                  {giornoDelBackup(daRipristinare.dati.esportatoIl) && (
                    <span className="form-hint"> · del {giornoDelBackup(daRipristinare.dati.esportatoIl).split('-').reverse().join('/')}</span>
                  )}
                </p>

                <p className="ripristino-conti">
                  <strong>{daRipristinare.turni}</strong> turn{daRipristinare.turni === 1 ? 'o' : 'i'} nel file
                  {' → '}
                  sostituiscono i <strong>{turniSalvati}</strong> di adesso
                </p>

                {daRipristinare.scartati.length > 0 && (
                  <p className="form-hint form-hint--warn">
                    {daRipristinare.scartati.length} vo{daRipristinare.scartati.length === 1 ? 'ce del file non è leggibile e verrà lasciata fuori' : 'ci del file non sono leggibili e verranno lasciate fuori'}
                    {' '}({[...new Set(daRipristinare.scartati.map(s => s.perche))].join(', ')}).
                  </p>
                )}

                <div className="ripristino-azioni">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={salvaPrimaDiSostituire}
                    disabled={backupBusy || turniSalvati === 0}
                  >
                    ⬇️ Salva prima quelli di adesso
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={confermaRipristino}
                    disabled={backupBusy}
                  >
                    Sostituisci
                  </button>
                  <button
                    type="button"
                    className="ripristino-annulla"
                    onClick={() => setDaRipristinare(null)}
                    disabled={backupBusy}
                  >
                    Annulla
                  </button>
                </div>
              </div>
            )}

            {backupMsg && (
              <p
                className={backupMsg.errore ? 'ai-error' : (backupMsg.attenzione ? 'form-hint form-hint--warn' : 'form-hint')}
                role="status"
              >
                {backupMsg.testo}
              </p>
            )}

            {/* Seconda via, quando non sappiamo se il file è arrivato. Resta
                visibile anche dopo aver copiato: se gli appunti non funzionano,
                questo riquadro è tutto ciò che separa l'utente dalla perdita dei
                dati, e nasconderlo per pulizia sarebbe la scelta sbagliata. */}
            {backupTesto && (
              <div className="backup-riserva">
                <button type="button" className="btn-secondary" onClick={copiaBackup}>
                  <Icona nome="appunti" /> Copia il backup
                </button>
                <textarea
                  className="backup-riserva-testo"
                  readOnly
                  value={backupTesto}
                  aria-label="Backup in formato testo, da copiare a mano"
                  onFocus={(e) => e.target.select()}
                />
              </div>
            )}
          </details>

          {/* Correzione degli orari a :50. È una MIGRAZIONE, non una funzione:
              compare solo se c'è qualcosa da correggere e sparisce da sola dopo. */}
          {daCorreggere.length > 0 && (
            <details className="settings-section">
              <summary className="settings-section-title"><Icona nome="attrezzi" /> Correggi orari a :50</summary>
              <p className="settings-section-desc">
                Sul foglio turni «16,50» vuol dire <strong>16:30</strong>. Gli import da foto
                più vecchi sono entrati con i minuti sbagliati: <strong>{daCorreggere.length} turni</strong>
                {' '}hanno un orario che finisce per <code>:50</code>. Portandoli a <code>:30</code> le ore
                del mese tornano a corrispondere a quelle della busta.
              </p>

              <ul className="correzioni-elenco">
                {daCorreggere.map(t => (
                  <li key={t.id}>
                    <strong>{t.date.slice(8)}/{t.date.slice(5, 7)}</strong>{' '}
                    {t.startTime}–{t.endTime} → {t.nuovoStart}–{t.nuovoEnd}
                  </li>
                ))}
              </ul>

              <div className="backup-row">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={handleEsportaBackup}
                  disabled={backupBusy}
                >
                  ⬇️ Esporta backup prima
                </button>
              </div>

              <div className="backup-row">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleCorreggiOrari}
                  disabled={backupBusy}
                >
                  <Icona nome="attrezzi" /> Correggi {daCorreggere.length} turni
                </button>
                <span className="form-hint">Modifica i turni salvati</span>
              </div>
            </details>
          )}
    </>
  );
}

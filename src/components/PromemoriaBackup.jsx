// Il promemoria del backup, in cima allo schermo come l'avviso iOS: quando
// parlare lo decidono i dati (`utils/promemoria-backup.js`) e il turno fra gli
// avvisi in alto lo decide App (`chiParlaInAlto`). «Non adesso» costa un tocco.

import { useCallback, useMemo, useState } from 'react';
import Icona from './Icona';
import {
  modificheScoperte, ricordareBackup, leggiBackupFatto, leggiRinviato, registraRinvio,
} from '../utils/promemoria-backup';

/**
 * Lo stato del promemoria. Si rilegge lo storage a ogni cambio di vista: il
 * backup si fa in Impostazioni, e tornando al calendario il promemoria deve
 * già sapere che è fatto.
 */
export function usePromemoriaBackup(shifts, impostazioni, view) {
  const [rinvii, setRinvii] = useState(0); // un «non adesso» rilegge lo storage
  const [rinviatoQui, setRinviatoQui] = useState(null); // se lo storage non scrive, vale la sessione
  const { fatto, rinviato } = useMemo(() => ({ fatto: leggiBackupFatto(), rinviato: leggiRinviato() }),
    [shifts, view, rinvii]); // eslint-disable-line react-hooks/exhaustive-deps -- lo storage non è uno stato React
  const cosa = useMemo(() => modificheScoperte({ turni: shifts, impostazioni }, fatto), [shifts, impostazioni, fatto]);
  const scoperti = cosa.totale;
  const nonAdesso = useCallback(() => {
    registraRinvio(scoperti); setRinviatoQui(scoperti); setRinvii((n) => n + 1);
  }, [scoperti]);
  const rinviatoA = rinviato ?? (fatto ? null : rinviatoQui);
  return { haDaDire: ricordareBackup({ scoperti, rinviatoA }), scoperti, soloTurni: cosa.nuovi === scoperti, ultimo: fatto?.il ?? null, nonAdesso };
}

export default function PromemoriaBackup({ parla, scoperti, soloTurni, ultimo, nonAdesso, onBackup }) {
  if (!parla) return null;
  const quando = ultimo ? new Date(ultimo).toLocaleDateString('it-IT', { day: 'numeric', month: 'long' }) : null;
  return (
    <div className="install-banner install-banner--backup" role="status">
      <span className="install-banner-icon promemoria-backup-icona"><Icona nome="salva" colore="#fff" /></span>
      <div className="install-banner-text">
        <strong>{scoperti} {soloTurni ? 'turni' : 'modifiche'} non sono in nessun backup</strong>
        <span>
          {quando ? `${soloTurni ? 'Li hai segnati' : 'Turni o impostazioni cambiati'} dopo l'ultimo backup (${quando}).` : 'Non hai ancora fatto un backup.'}
          {' '}Se perdi o cambi il telefono, sono solo qui.
        </span>
        <span className="promemoria-backup-azioni">
          <button type="button" className="btn btn-primary" onClick={onBackup}>Fai il backup</button>
          <button type="button" className="btn promemoria-backup-no" onClick={nonAdesso}>Non adesso</button>
        </span>
      </div>
    </div>
  );
}

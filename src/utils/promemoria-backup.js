// Il promemoria del backup (dicembre 2026, A5 del piano). Nasce dai DATI, non da
// un timer: parla quando ci sono abbastanza turni che non stanno in nessun
// backup, cioè segnati dopo l'ultimo. Il backup è la sola copia fuori dal
// telefono (su iPhone senza Home Safari cancella tutto dopo sette giorni, e
// chiunque può perdere o cambiare il telefono).
//
// «Non adesso» non è un «no» per sempre: si ricorda quanti turni erano scoperti
// in quel momento, e si torna a parlare solo dopo altri `SOGLIA_BACKUP` turni.
// Le funzioni di decisione sono pure: `node scripts/check-promemoria-backup.mjs`.

export const KEY_BACKUP_FATTO = 'turni_backup_fatto';     // {il: ISO, id: [...]} dell'ultimo backup
export const KEY_BACKUP_RINVIATO = 'turni_backup_rinviato'; // turni scoperti al «non adesso»
export const SOGLIA_BACKUP = 20;

/** Quanti dei turni di adesso non stanno nell'ultimo backup (tutti, se non ce n'è). */
export function turniScoperti(idTurni = [], fatto = null) {
  const nelBackup = new Set(Array.isArray(fatto?.id) ? fatto.id : []);
  return idTurni.filter((id) => !nelBackup.has(id)).length;
}

/**
 * Tocca al promemoria? Dai {@link SOGLIA_BACKUP} turni scoperti in su; dopo un
 * «non adesso», solo quando se ne sono aggiunti altrettanti.
 */
export function ricordareBackup({ scoperti = 0, rinviatoA = null } = {}) {
  if (scoperti < SOGLIA_BACKUP) return false;
  return rinviatoA == null || scoperti >= rinviatoA + SOGLIA_BACKUP;
}

const leggi = (k) => {
  try { return JSON.parse(localStorage.getItem(k) ?? 'null'); } catch { return null; }
};

export const leggiBackupFatto = () => leggi(KEY_BACKUP_FATTO);
export const leggiRinviato = () => {
  const n = Number(leggi(KEY_BACKUP_RINVIATO));
  return Number.isFinite(n) && n > 0 ? n : null;
};

/** Un backup fatto (o ripristinato): i suoi turni sono al sicuro, il «non adesso» si azzera. */
export function registraBackup(idTurni, il = new Date().toISOString()) {
  try {
    localStorage.setItem(KEY_BACKUP_FATTO, JSON.stringify({ il, id: idTurni }));
    localStorage.removeItem(KEY_BACKUP_RINVIATO);
  } catch { /* senza storage il promemoria tornerà: meglio che tacere */ }
}

export function registraRinvio(scoperti) {
  try { localStorage.setItem(KEY_BACKUP_RINVIATO, String(scoperti)); } catch { /* vale per la sessione */ }
}

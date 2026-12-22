// Il promemoria del backup (dicembre 2026, A5 del piano). Nasce dai DATI, non da
// un timer: parla quando ci sono abbastanza turni che non stanno in nessun
// backup, cioè segnati dopo l'ultimo. Il backup è la sola copia fuori dal
// telefono (su iPhone senza Home Safari cancella tutto dopo sette giorni, e
// chiunque può perdere o cambiare il telefono).
//
// «Non adesso» non è un «no» per sempre: si ricorda quanti turni erano scoperti
// in quel momento, e si torna a parlare solo dopo altri `SOGLIA_BACKUP` turni.
// Dal 22/12/2026 contano anche i turni CORRETTI e le impostazioni cambiate: chi sistemava
// venti turni non risultava avere niente da salvare. Del backup si ricorda un'impronta per
// turno e per impostazione, non il contenuto.
// Le funzioni di decisione sono pure: `node scripts/check-promemoria-backup.mjs`.

export const KEY_BACKUP_FATTO = 'turni_backup_fatto';     // {il: ISO, id: [...], turni: [impronte], impostazioni: {chiave: impronta}}
export const KEY_BACKUP_RINVIATO = 'turni_backup_rinviato'; // turni scoperti al «non adesso»
export const SOGLIA_BACKUP = 20;

/** Quanti dei turni di adesso non stanno nell'ultimo backup (tutti, se non ce n'è). */
export function turniScoperti(idTurni = [], fatto = null) {
  const nelBackup = new Set(Array.isArray(fatto?.id) ? fatto.id : []);
  return idTurni.filter((id) => !nelBackup.has(id)).length;
}

// Vuoto, falso e assente sono la stessa cosa: un'impostazione nuova arrivata con un
// aggiornamento, o una nota vuota, non è una modifica di chi usa l'app.
const vuoto = (v) => v == null || v === '' || v === false || v === 0 || (typeof v === 'object' && !Object.keys(v).length);
const ordinato = (v) => (v && typeof v === 'object' && !Array.isArray(v)
  ? Object.fromEntries(Object.keys(v).filter((k) => !vuoto(v[k])).sort().map((k) => [k, ordinato(v[k])]))
  : Array.isArray(v) ? v.map(ordinato) : v);

/** Un'impronta corta: dice «è cambiato», non cosa c'era. */
export function impronta(v) {
  if (vuoto(v)) return 0;
  const t = JSON.stringify(ordinato(v));
  let h = 7;
  for (let i = 0; i < t.length; i += 1) h = (h * 31 + t.charCodeAt(i)) | 0;
  return h || 1;
}

/** Quello che si ricorda di un backup. */
export function fotografiaBackup({ turni, impostazioni }, il) {
  const t = turni || {};
  const id = Object.keys(t);
  return {
    il, id, turni: id.map((k) => impronta(t[k])),
    impostazioni: Object.fromEntries(Object.entries(impostazioni || {}).filter(([, v]) => !vuoto(v)).map(([k, v]) => [k, impronta(v)])),
  };
}

/**
 * Cosa non sta nell'ultimo backup: turni nuovi, turni corretti dopo, impostazioni cambiate.
 * I backup registrati prima del 22/12/2026 non hanno impronte: lì contano solo i nuovi.
 */
export function modificheScoperte({ turni, impostazioni }, fatto = null) {
  const t = turni || {};
  const nuovi = turniScoperti(Object.keys(t), fatto);
  let corretti = 0;
  let cambiate = 0;
  if (Array.isArray(fatto?.id) && Array.isArray(fatto?.turni)) {
    fatto.id.forEach((k, i) => { if (t[k] && impronta(t[k]) !== fatto.turni[i]) corretti += 1; });
    const prima = fatto.impostazioni || {};
    for (const k of new Set([...Object.keys(prima), ...Object.keys(impostazioni || {})])) {
      if (impronta(impostazioni?.[k]) !== (prima[k] || 0)) cambiate += 1;
    }
  }
  return { nuovi, corretti, impostazioni: cambiate, totale: nuovi + corretti + cambiate };
}

/**
 * Tocca al promemoria? Dalle {@link SOGLIA_BACKUP} modifiche scoperte in su; dopo un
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

/** Un backup fatto (o ripristinato): quel che contiene è al sicuro, il «non adesso» si azzera. */
export function registraBackup(contenuto, il = new Date().toISOString()) {
  try {
    localStorage.setItem(KEY_BACKUP_FATTO, JSON.stringify(fotografiaBackup(contenuto, il)));
    localStorage.removeItem(KEY_BACKUP_RINVIATO);
  } catch { /* senza storage il promemoria tornerà: meglio che tacere */ }
}

export function registraRinvio(scoperti) {
  try { localStorage.setItem(KEY_BACKUP_RINVIATO, String(scoperti)); } catch { /* vale per la sessione */ }
}

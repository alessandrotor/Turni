// Avvertenza sull'invio della foto del foglio turni.
// La foto di un foglio turni contiene i nomi dei COLLEGHI: prima di mandarla a un servizio
// esterno si dice cosa comporta, PRIMA di scegliere il file (l'unico momento in cui può
// cambiare la decisione). Vive fuori dal componente: è una proprietà dell'INVIO. Non sta in
// services/gemini.js perché il calendario la importa subito, e Gemini va caricato
// solo quando si sceglie la foto.
const KEY_INVIO_FOTO = 'turni_invio_foto_ok';

export function accettatoInvioFoto() {
  try {
    return localStorage.getItem(KEY_INVIO_FOTO) === '1';
  } catch {
    // Storage non disponibile: si mostra l'avvertenza ogni volta. Mostrarla di
    // troppo è meglio che saltarla.
    return false;
  }
}

export function accettaInvioFoto() {
  try {
    localStorage.setItem(KEY_INVIO_FOTO, '1');
  } catch { /* senza storage ricomparirà: non è un errore da mostrare */ }
}

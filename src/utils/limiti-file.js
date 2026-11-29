// Quanto può pesare un file scelto dall'utente prima di leggerlo.
//
// Non è una difesa da un attaccante: il file lo sceglie chi usa l'app, sul suo
// telefono. È una difesa dallo sbaglio — il video al posto del PDF, l'archivio
// zip al posto del backup — che altrimenti si legge tutto in memoria e blocca
// la pagina senza un messaggio. I tetti stanno larghi sopra il caso vero:
//
// - backup: il localStorage tiene 5-10 MB in tutto, quindi un backup più
//   grosso non può essere uscito da quest'app;
// - cedolino: un PDF Zucchetti pesa qualche centinaio di KB;
// - immagine: la foto di un telefono recente sta sotto i 15 MB.
//
// → scripts/check-limiti-file.mjs, che verifica anche che ogni lettore di file
//   dell'app passi da qui.

const MB = 1024 * 1024;

export const LIMITI = {
  backup: { byte: 10 * MB, testo: 'Questo file è troppo grande per essere un backup di Segnaturni (oltre 10 MB): controlla di aver scelto il .json giusto.' },
  cedolino: { byte: 20 * MB, testo: 'Questo PDF è troppo grande per essere una busta paga (oltre 20 MB): controlla di aver scelto il file giusto.' },
  immagine: { byte: 30 * MB, testo: 'Questa immagine è troppo grande (oltre 30 MB): prova con uno screenshot o una foto più piccola.' },
};

/**
 * Il messaggio da mostrare se `file` supera il tetto del suo tipo, altrimenti `null`.
 * @param {{ size?: number } | null | undefined} file
 * @param {keyof typeof LIMITI} tipo
 */
export function fileTroppoGrande(file, tipo) {
  const limite = LIMITI[tipo];
  if (!limite) throw new Error(`Tipo di file sconosciuto: ${tipo}`);
  return file && typeof file.size === 'number' && file.size > limite.byte ? limite.testo : null;
}


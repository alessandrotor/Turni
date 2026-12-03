// Il lordo scritto a mano nella pagina «Ci perdo?». Chi scrive una cifra in
// italiano mette i punti delle migliaia («16.700»), ma c'è anche chi scrive
// «16500.50» o «16 500 €». Prima via spazi e simboli — altrimenti «16 500»
// diventa 16 — poi la stessa lettura dell'app (`parseNum`), che prende il
// punto per migliaia solo a gruppi di tre cifre. Riscontro: check-leggi-euro.mjs.

import { parseNum } from '../motore/pay.js';

export const leggiEuro = (testo) => Math.max(0, parseNum(String(testo ?? '').replace(/[^\d,.]/g, '')));

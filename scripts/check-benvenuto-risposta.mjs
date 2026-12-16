// Riscontro: la risposta della vetrina («A dicembre ci perdi?») è `ciPerdo()`
// sul lordo annuo = mensile × mensilità, e niente altro. Se la pagina facesse
// un conto suo, dalla vetrina e da /ci-perdo/ uscirebbero cifre diverse per lo
// stesso lordo. Il 16/12/2026 il mockup diceva 129 € a 1.390 €/mese: con 14
// mensilità sono 19.460 € l'anno, oltre la buca, e la risposta giusta è
// «non ci perdi niente» — una cifra scritta a mano non l'avrebbe detto.
import { rispostaMensile } from '../src/benvenuto/risposta.js';
import { ciPerdo, POSIZIONE } from '../src/motore/restituzione.js';

let ko = 0;
const verifica = (nome, ok) => { if (!ok) ko++; console.log(`${ok ? '  ok' : 'FALLITO'}  ${nome}`); };

verifica('campo vuoto o 0: nessuna risposta', rispostaMensile(0, 14) === null && rispostaMensile(NaN, 14) === null);
verifica('mensilità fuori da 12-14: nessuna risposta', rispostaMensile(1200, 15) === null);

for (const [mensile, mesi] of [[1150, 14], [1185, 14], [1390, 14], [1185, 13], [1185, 12], [1500, 12]]) {
  const r = rispostaMensile(mensile, mesi);
  const v = ciPerdo(mensile * mesi, {});
  verifica(`${mensile} €/mese × ${mesi} = ${mensile * mesi} €/anno → «${r.titolo}»`,
    r.perso === (v.posizione === POSIZIONE.SOTTO ? 0 : v.perso)
    && (v.totale < 0) === (r.tono === 'male' && v.posizione !== POSIZIONE.SOTTO));
}

// Le tre posizioni esistono davvero, a mensilità 14, e sono quelle del mockup.
verifica('1.150 €/mese: sotto la soglia', rispostaMensile(1150, 14).tono === 'bene' && rispostaMensile(1150, 14).perso === 0);
verifica('1.185 €/mese: dentro la buca, ci si perde', rispostaMensile(1185, 14).tono === 'male');
verifica('1.390 €/mese: oltre, non si perde', rispostaMensile(1390, 14).tono === 'bene' && rispostaMensile(1390, 14).perso > 0);
verifica('stesso lordo, meno mensilità: si sposta sotto la soglia', rispostaMensile(1185, 13).perso === 0);

if (ko) { console.error(`${ko} casi sbagliati`); process.exit(1); }
console.log('vetrina: la risposta è quella di ciPerdo');

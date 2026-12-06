// Il contatore visite: Matomo, installato sullo stesso hosting europeo del
// sito (IONOS, cartella `statistiche`, vedi matomo/LEGGIMI.md).
//
// Un file solo per tutte le pagine (app, vetrina, «Ci perdo?», guide), e
// servito dal sito stesso: la CSP non ammette script inline, e così chi
// cambia indirizzo o impostazioni lo fa in un punto.
//
// COSA MANDA: la pagina vista, da dove si arriva, il tipo di dispositivo.
// MAI turni, cifre o impostazioni: del localStorage questo file legge una
// sola chiave sua (qui sotto), e l'app non gli passa niente. Senza cookie (`disableCookies`): nessun
// identificativo resta sul telefono, quindi nessun banner del consenso. L'IP
// lo accorcia Matomo stesso (impostazione del pannello, matomo/LEGGIMI.md).
//
// CONTA SOLO SUL SITO VERO. Il sito di prova, le anteprime e il computer di
// chi sviluppa non sporcano i numeri del lancio: su un indirizzo che non è in
// SITI questo file non fa niente. Beta (beta.segnaturni.it) conta a parte,
// nel sito 2 di Matomo: le prove prima del rilascio non si mescolano col lancio.
//
// E NON CONTA CHI LO MANTIENE. Aprire una volta `?noncontarmi` su un browser
// ci lascia `segnaturni_noncontare` e da lì in poi quel browser non manda più
// niente, nemmeno per quella visita; `?contami` lo toglie. La chiave non
// comincia con `turni_`, quindi non entra nei backup. Vale finché il browser
// tiene i dati del sito (niente incognito; su iPhone Safari e l'app in Home
// hanno memorie separate).
(function () {
  var CHIAVE = 'segnaturni_noncontare';
  try {
    if (/[?&]noncontarmi\b/.test(location.search)) localStorage.setItem(CHIAVE, '1');
    if (/[?&]contami\b/.test(location.search)) localStorage.removeItem(CHIAVE);
    if (localStorage.getItem(CHIAVE)) return;
  } catch (e) {
    // Storage bloccato: si conta come prima.
  }
  var MATOMO = 'https://statistiche.segnaturni.it/';
  var SITI = { 'segnaturni.it': 1, 'beta.segnaturni.it': 2 };
  var id = SITI[location.hostname];
  if (!id) return;
  var _paq = (window._paq = window._paq || []);
  _paq.push(['disableCookies']);
  // POST: la richiesta passa da connect-src, non da un'immagine (img-src).
  _paq.push(['setRequestMethod', 'POST']);
  _paq.push(['trackPageView']);
  _paq.push(['enableLinkTracking']);
  _paq.push(['setTrackerUrl', MATOMO + 'matomo.php']);
  _paq.push(['setSiteId', String(id)]);
  var s = document.createElement('script');
  s.async = true;
  // matomo.js dal sito stesso (lo copia pubblica-produzione.yml): la CSP non
  // ammette script da fuori. A statistiche.segnaturni.it vanno solo i dati.
  s.src = '/matomo.js';
  document.head.appendChild(s);
})();

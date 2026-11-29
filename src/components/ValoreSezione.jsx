// Il valore di una sezione di Impostazioni, scritto accanto al titolo quando è
// chiusa (utils/riassunto-impostazioni.js). Vuoto: non compare.
export default function ValoreSezione({ testo }) {
  return testo ? <span className="settings-section-valore">{testo}</span> : null;
}

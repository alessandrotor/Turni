// Il controllo giornaliero degli avvisi di sicurezza:
//
//   node scripts/avvisi-sicurezza.mjs <cartella-uscita>
//
// Lo lancia `avvisi-sicurezza.yml` ogni mattina. SEGNALA E BASTA: non
// installa, non aggiorna, non apre richieste di modifica. Scrive due file:
//   <cartella>/rapporto.md  il testo per la persona (va nell'issue «Avvisi»)
//   <cartella>/stato.json   { avvisi: [chiavi], errori: n }, per decidere se
//                           l'issue va aperta, aggiornata o chiusa
//
// COSA GUARDA
// · le librerie npm dell'app e del worker, con `npm audit` sul solo
//   package-lock (niente installazione, nessun codice di terzi eseguito). Le
//   divide fra quelle che finiscono nell'app di chi la usa e quelle che
//   servono solo a costruirla: la gravità di un avviso non dice da sola se
//   arriva a qualcuno;
// · le azioni di GitHub dei workflow. Sono fissate al codice del commit, e
//   quel codice non dice la versione: la si ricava dai tag del loro
//   repository, poi si chiede a OSV (osv.dev) se quella versione ha avvisi;
// · Matomo sul nostro hosting. La versione installata la legge il workflow
//   dal server (`core/Version.php`, in sola lettura) e arriva qui in
//   MATOMO_VERSIONE; si confronta con l'ultima uscita e si chiede a OSV.
//   Matomo si aggiorna dal suo pannello, non da Dependabot: senza questa
//   riga nessuno lo guarderebbe.
//
// UN CONTROLLO CHE NON RIESCE NON È UN «TUTTO A POSTO». Se una fonte non
// risponde, il rapporto lo dice e `errori` sale: il workflow allora non
// chiude un'issue aperta, perché il silenzio di un servizio irraggiungibile
// non è la prova che l'avviso non c'è più.

import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const RADICE = join(dirname(fileURLToPath(import.meta.url)), '..');
const USCITA = process.argv[2] || join(RADICE, 'avvisi-sicurezza');
const TOKEN = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || '';

const GRAVITA = { critical: 'critica', high: 'alta', moderate: 'media', low: 'bassa', info: 'informativa' };
const ORDINE = ['critical', 'high', 'moderate', 'low', 'info'];

const avvisi = new Set();
const errori = [];

async function chiedi(url, opzioni = {}) {
  const risposta = await fetch(url, { ...opzioni, signal: AbortSignal.timeout(20000) });
  if (!risposta.ok) throw new Error(`${url} → HTTP ${risposta.status}`);
  return risposta.json();
}

function github(percorso) {
  const intestazioni = { Accept: 'application/vnd.github+json', 'User-Agent': 'turni-avvisi-sicurezza' };
  if (TOKEN) intestazioni.Authorization = `Bearer ${TOKEN}`;
  return chiedi(`https://api.github.com${percorso}`, { headers: intestazioni });
}

function osv(ecosistema, nome, versione) {
  return chiedi('https://api.osv.dev/v1/query', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ package: { ecosystem: ecosistema, name: nome }, version: versione }),
  }).then((r) => r.vulns || []);
}

// ── npm ───────────────────────────────────────────────────────────────────

function audit(cartella, soloApp) {
  const argomenti = ['audit', '--json', '--package-lock-only'];
  if (soloApp) argomenti.push('--omit=dev');
  const esito = spawnSync('npm', argomenti, { cwd: cartella, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  let dati;
  try { dati = JSON.parse(esito.stdout); } catch { throw new Error(`npm audit in ${cartella}: risposta illeggibile`); }
  if (dati.error) throw new Error(`npm audit in ${cartella}: ${dati.error.summary || dati.error.code}`);
  return dati.vulnerabilities || {};
}

// Un avviso npm sta nel `via` dei pacchetti che lo contengono: qui si
// raccolgono gli avvisi veri (oggetti), non le catene «dipende da».
function avvisiNpm(vulnerabilita) {
  const trovati = new Map();
  for (const voce of Object.values(vulnerabilita)) {
    for (const via of voce.via || []) {
      if (typeof via !== 'object') continue;
      const id = (via.url || '').split('/').pop() || `npm-${via.source}`;
      if (!trovati.has(id)) {
        trovati.set(id, {
          id, pacchetto: via.name, titolo: via.title, url: via.url,
          gravita: via.severity, versioni: via.range, correzione: voce.fixAvailable,
        });
      }
    }
  }
  return [...trovati.values()];
}

function correzione(fix) {
  if (fix === true) return 'si corregge con `npm audit fix`';
  if (fix && typeof fix === 'object') {
    return fix.isSemVerMajor
      ? `si corregge passando a ${fix.name} ${fix.version} (versione maggiore: cambia comportamento, da provare)`
      : `si corregge con ${fix.name} ${fix.version}`;
  }
  return 'nessuna correzione pubblicata per ora';
}

// Un pacchetto per riga, gli avvisi sotto in una tendina: il worker da solo
// ne ha avuti venti in un giorno, tutti su due pacchetti, e venti righe in
// fila nascondono la sola cosa che serve sapere: chi è colpito e come si
// corregge.
function righeNpm(elenco) {
  const perPacchetto = new Map();
  for (const a of elenco) {
    if (!perPacchetto.has(a.pacchetto)) perPacchetto.set(a.pacchetto, []);
    perPacchetto.get(a.pacchetto).push(a);
  }
  const righe = [];
  for (const [pacchetto, lista] of perPacchetto) {
    lista.sort((a, b) => ORDINE.indexOf(a.gravita) - ORDINE.indexOf(b.gravita));
    const conta = ORDINE.filter((g) => lista.some((a) => a.gravita === g))
      .map((g) => `${lista.filter((a) => a.gravita === g).length} ${GRAVITA[g]}`).join(', ');
    const n = lista.length === 1 ? '1 avviso' : `${lista.length} avvisi`;
    righe.push(`- **${pacchetto}**: ${n} (gravità: ${conta}); ${correzione(lista[0].correzione)}.`);
    righe.push('  <details><summary>Elenco</summary>', '');
    for (const a of lista) righe.push(`  - ${GRAVITA[a.gravita] || a.gravita}: ${a.titolo} ([${a.id}](${a.url})), versioni \`${a.versioni}\``);
    righe.push('', '  </details>');
  }
  return righe;
}

function sezioneNpm(nome, sigla, cartella) {
  const righe = [`## ${nome}`, ''];
  try {
    const tutti = avvisiNpm(audit(cartella, false));
    const app = new Set(avvisiNpm(audit(cartella, true)).map((a) => a.id));
    for (const a of tutti) avvisi.add(`npm:${sigla}:${a.id}`);
    const nellApp = tutti.filter((a) => app.has(a.id));
    const strumenti = tutti.filter((a) => !app.has(a.id));
    if (!tutti.length) righe.push('Nessun avviso.');
    if (nellApp.length) {
      righe.push('**Finiscono in ciò che arriva a chi lo usa:**', ...righeNpm(nellApp), '');
    }
    if (strumenti.length) {
      righe.push('Solo strumenti di sviluppo (servono a costruire o pubblicare, non arrivano a chi usa l\'app):', ...righeNpm(strumenti));
    }
  } catch (e) {
    errori.push(e.message);
    righe.push(`⚠️ Non sono riuscito a controllare: ${e.message}`);
  }
  return righe.join('\n');
}

// ── azioni di GitHub ──────────────────────────────────────────────────────

function azioniUsate() {
  const cartella = join(RADICE, '.github/workflows');
  const azioni = new Map();
  for (const file of readdirSync(cartella).filter((f) => /\.ya?ml$/.test(f))) {
    for (const riga of readFileSync(join(cartella, file), 'utf8').split('\n')) {
      const m = riga.match(/uses:\s*([\w.-]+\/[\w.-]+)(?:\/[\w./-]+)?@([0-9a-f]{40}|[\w.-]+)/);
      if (!m) continue;
      const chiave = `${m[1]}@${m[2]}`;
      if (!azioni.has(chiave)) azioni.set(chiave, { repo: m[1], ref: m[2], file: new Set() });
      azioni.get(chiave).file.add(file);
    }
  }
  return [...azioni.values()];
}

// Fra i tag che puntano allo stesso commit (v4 e v4.2.2) vale il più preciso.
async function versioneDelCommit(repo, sha) {
  let migliore = null;
  for (let pagina = 1; pagina <= 5; pagina++) {
    const tag = await github(`/repos/${repo}/tags?per_page=100&page=${pagina}`);
    for (const t of tag) {
      if (t.commit?.sha === sha && /^v?\d/.test(t.name) && (!migliore || t.name.length > migliore.length)) migliore = t.name;
    }
    if (tag.length < 100) break;
  }
  return migliore;
}

async function sezioneAzioni() {
  const righe = ['## Azioni di GitHub (workflow)', ''];
  for (const azione of azioniUsate()) {
    const dove = [...azione.file].join(', ');
    try {
      const fissata = /^[0-9a-f]{40}$/.test(azione.ref);
      const tag = fissata ? await versioneDelCommit(azione.repo, azione.ref) : azione.ref;
      if (!tag) {
        righe.push(`- ${azione.repo}: non riconosco la versione del commit ${azione.ref.slice(0, 7)} (${dove}).`);
        continue;
      }
      const versione = tag.replace(/^v/, '');
      // Un tag di sola versione maggiore (v4) non dice a OSV quale 4.x: si
      // segnala, invece di rispondere «nessun avviso» su una domanda vaga.
      if (!/^\d+\.\d+/.test(versione)) {
        righe.push(`- ${azione.repo} ${tag}: è fissata alla sola versione maggiore, non so dire quale ${tag}.x (${dove}).`);
        continue;
      }
      const vuln = await osv('GitHub Actions', azione.repo, versione);
      if (!vuln.length) {
        righe.push(`- ${azione.repo} ${tag}: nessun avviso.`);
        continue;
      }
      for (const v of vuln) {
        avvisi.add(`azione:${azione.repo}:${v.id}`);
        righe.push(`- **${azione.repo} ${tag}**: ${v.summary || v.id} ([${v.id}](https://osv.dev/vulnerability/${v.id})). Usata in ${dove}.`);
      }
    } catch (e) {
      errori.push(e.message);
      righe.push(`- ⚠️ ${azione.repo}: non sono riuscito a controllare (${e.message}).`);
    }
  }
  return righe.join('\n');
}

// ── Matomo ────────────────────────────────────────────────────────────────

const comeNumeri = (v) => v.split(/[.-]/).map((p) => parseInt(p, 10) || 0);
function piuNuova(a, b) {
  const [x, y] = [comeNumeri(a), comeNumeri(b)];
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
  }
  return false;
}

async function sezioneMatomo() {
  const righe = ['## Matomo (statistiche.segnaturni.it)', ''];
  const installata = (process.env.MATOMO_VERSIONE || '').trim();
  try {
    const ultima = (await github('/repos/matomo-org/matomo/releases/latest')).tag_name.replace(/^v/, '');
    if (!installata) {
      errori.push('versione di Matomo installata non letta');
      righe.push(`⚠️ Non sono riuscito a leggere la versione installata sul server. L'ultima uscita è la ${ultima}.`);
      return righe.join('\n');
    }
    if (piuNuova(ultima, installata)) {
      avvisi.add(`matomo:aggiornamento:${ultima}`);
      righe.push(`- **C'è una versione nuova**: installata ${installata}, ultima ${ultima} ([note di rilascio](https://matomo.org/changelog/)). Si aggiorna dal pannello di Matomo.`);
    } else {
      righe.push(`- Installata la ${installata}, che è l'ultima.`);
    }
    const vuln = await osv('Packagist', 'matomo/matomo', installata);
    for (const v of vuln) {
      avvisi.add(`matomo:${v.id}`);
      righe.push(`- **Avviso sulla ${installata}**: ${v.summary || v.id} ([${v.id}](https://osv.dev/vulnerability/${v.id})).`);
    }
    if (!vuln.length) righe.push(`- Nessun avviso pubblicato sulla ${installata}.`);
  } catch (e) {
    errori.push(e.message);
    righe.push(`⚠️ Non sono riuscito a controllare: ${e.message}`);
  }
  return righe.join('\n');
}

// ── rapporto ──────────────────────────────────────────────────────────────

const oggi = new Date().toLocaleDateString('it-IT', { timeZone: 'Europe/Rome', day: 'numeric', month: 'long', year: 'numeric' });
const sezioni = [
  sezioneNpm('App (librerie npm)', 'app', RADICE),
  sezioneNpm('Worker del proxy IA (librerie npm)', 'worker', join(RADICE, 'worker')),
  await sezioneAzioni(),
  await sezioneMatomo(),
];

const quanti = avvisi.size;
const testa = quanti
  ? `**${quanti === 1 ? 'Un avviso da guardare' : `${quanti} avvisi da guardare`}.** Non ho aggiornato né installato niente: decidi tu cosa fare.`
  : 'Nessun avviso.';
const rapporto = [
  `# Avvisi di sicurezza, ${oggi}`,
  '',
  testa + (errori.length ? ` Attenzione: ${errori.length === 1 ? 'un controllo non è riuscito' : `${errori.length} controlli non sono riusciti`}, vedi sotto.` : ''),
  '',
  ...sezioni.flatMap((s) => [s, '']),
  '---',
  '_Controllo automatico di ogni mattina (`avvisi-sicurezza.yml`). Segnala soltanto: gli aggiornamenti si fanno a mano._',
].join('\n');

mkdirSync(USCITA, { recursive: true });
writeFileSync(join(USCITA, 'rapporto.md'), rapporto);
writeFileSync(join(USCITA, 'stato.json'), JSON.stringify({ avvisi: [...avvisi].sort(), errori: errori.length }));
console.log(rapporto);

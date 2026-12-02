// Concoursier — lancé par la GitHub Action : récupère les concours et met à jour concours.json
import fs from 'node:fs';
import { DEFAULT_SOURCES, collect, cleanSources } from './scraper.mjs';

const OUT = 'concours.json';
const now = new Date(), today = now.toISOString().slice(0, 10);
let prev = { items: [] };
try { prev = JSON.parse(fs.readFileSync(OUT, 'utf8')); } catch { /* premier passage */ }
let custom = [];
try { custom = cleanSources(JSON.parse(fs.readFileSync('sources.json', 'utf8'))); } catch { /* pas de sources perso */ }

const sources = [...DEFAULT_SOURCES, ...custom];
const known = new Map((prev.items || []).map(i => [i.url, i]));
const { items, errors } = await collect(sources, { deadline: Date.now() + 150_000, known, max: 200, workers: 6 });

// Fusion : on garde les concours déjà connus tant qu'ils ne sont pas terminés
// (fin non précisée : gardés 45 jours après leur détection)
const merged = new Map();
for (const it of prev.items || []) {
  const alive = it.end ? it.end >= today : (now - new Date(it.first)) < 45 * 864e5;
  if (alive) merged.set(it.url, it);
}
let added = 0;
for (const it of items) {
  const old = merged.get(it.url) || known.get(it.url);
  if (!old) added++;
  merged.set(it.url, { ...old, ...Object.fromEntries(Object.entries(it).filter(([, v]) => v != null && v !== '')), first: old?.first || now.toISOString() });
}
const list = [...merged.values()].filter(it => it.achat !== true && (!it.end || it.end >= today)).sort((a, b) => String(b.first).localeCompare(String(a.first)));

added = list.filter(it => it.first === now.toISOString()).length;
const body = { count: list.length, sources: sources.map(s => s.name), errors, items: list };
const same = JSON.stringify({ ...prev, updatedAt: undefined }) === JSON.stringify({ updatedAt: undefined, ...body });
console.log(`${items.length} lus, ${added} nouveaux, ${list.length} en cours, ${errors.length} source(s) en échec`);
for (const e of errors) console.log(`  ⚠ ${e.src} : ${e.msg}`);
if (!items.length && errors.length === sources.length && prev.items?.length) { console.log('Toutes les sources ont échoué : fichier conservé.'); process.exit(0); }
if (same) { console.log('Rien de neuf.'); process.exit(0); }
fs.writeFileSync(OUT, JSON.stringify({ updatedAt: now.toISOString(), ...body }, null, 1) + '\n');

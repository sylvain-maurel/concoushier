// Concoursier — moteur de récupération des jeux concours (utilisé par la GitHub Action et la fonction Netlify)

export const DEFAULT_SOURCES = [
  { name: 'BonsPlansMania', url: 'https://bonsplansmania.fr/categorie/concours', type: 'html', match: '/article/[a-z0-9-]+' },
  { name: 'BonsPlansMania p2', url: 'https://bonsplansmania.fr/categorie/concours?page=2', type: 'html', match: '/article/[a-z0-9-]+' },
  { name: 'Jeu-Concours.biz', url: 'https://www.jeu-concours.biz/', type: 'html', match: '/\\d{4}/\\d{2}/\\d{2}/[a-z0-9-]+\\.html' }
];

const MONTHS = { janvier: 1, fevrier: 2, mars: 3, avril: 4, mai: 5, juin: 6, juillet: 7, aout: 8, septembre: 9, octobre: 10, novembre: 11, decembre: 12 };
const MONTH_RE = 'janvier|f[ée]vrier|mars|avril|mai|juin|juillet|ao[uû]t|septembre|octobre|novembre|d[ée]cembre';
const KW_RE = "(?:jusqu['’]au|fin(?: du jeu| des participations)?\\s*:?|cl[oô]ture(?: le)?\\s*:?|se termine le|avant le|au)";
const UA = 'Mozilla/5.0 (compatible; Concoursier/1.0; +https://netlify.app)';

const noAcc = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '');
const pad = n => String(n).padStart(2, '0');

export function decode(s = '') {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&nbsp;/g, ' ').replace(/&rsquo;|&lsquo;/g, '’').replace(/&laquo;/g, '«').replace(/&raquo;/g, '»')
    .replace(/&eacute;/g, 'é').replace(/&egrave;/g, 'è').replace(/&agrave;/g, 'à').replace(/&ccedil;/g, 'ç')
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
}
export const strip = s => decode(String(s).replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();

// Date de fin en français -> 'YYYY-MM-DD' (année déduite si absente)
export function parseFrDate(text, ref = new Date()) {
  const t = noAcc(String(text).toLowerCase());
  const mk = (d, mo, y) => {
    const day = d === '1er' ? 1 : +d;
    const month = typeof mo === 'number' ? mo : MONTHS[noAcc(mo)];
    if (!month || day < 1 || day > 31) return null;
    let year = y ? (+y < 100 ? 2000 + +y : +y) : ref.getFullYear();
    if (!y) { const c = new Date(year, month - 1, day); if (c < new Date(ref.getTime() - 45 * 864e5)) year++; }
    return `${year}-${pad(month)}-${pad(day)}`;
  };
  let m = t.match(new RegExp(KW_RE + '\\s*(?:le\\s*)?(?:(?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)\\s+)?(1er|\\d{1,2})\\s+(' + noAcc(MONTH_RE) + ')(?:\\s+(\\d{4}))?'));
  if (m) return mk(m[1], m[2], m[3]);
  m = t.match(new RegExp(KW_RE + '\\s*(?:le\\s*)?(\\d{1,2})\\/(\\d{1,2})\\/(\\d{2,4})'));
  if (m) return mk(m[1], +m[2], m[3]);
  return null;
}

export function classify(text) {
  const t = noAcc(String(text).toLowerCase());
  const types = [];
  if (/calendrier de l['’]avent|chaque jour|quotidien|tous les jours|une case par jour|par jour/.test(t)) types.push('quotidien');
  if (/instant[s]? gagnant/.test(t)) types.push('instant');
  if (/tirage au sort|tire au sort/.test(t)) types.push('tirage');
  let achat = null;
  if (/avec achat|preuve d['’]achat|ticket de caisse|apres achat|sur achat|achat obligatoire/.test(t)) achat = true;
  else if (/sans obligation d['’]achat|sans achat/.test(t)) achat = false;
  return { types, achat };
}

export function guessOrg(title) {
  const m = String(title).match(/^(?:jeu[- ]concours|concours|grand jeu(?: de l['’]avent)?|jeu|calendrier de l['’]avent|calendrier|jackpot de no[eë]l|la hotte de no[eë]l)\s+(?:de\s+no[eë]l\s+)?(?:de\s+(?:l['’])?|du\s+|des\s+)?([^:–|]{2,40}?)(?:\s+20\d\d|\s*[:–|,]|\s+[-–]\s|$)/i);
  return m ? m[1].replace(/\s+(?:à|a)\s+gagner.*$/i, '').trim() : null;
}

export function guessPrize(text) {
  const t = String(text);
  let m = t.match(/[:–]\s*([^:–.!?]{3,100}?)\s+(?:à|a) gagner/i);
  if (m) return m[1].trim();
  m = t.match(/(?:à gagner|gagnez|remportez|tentez de (?:gagner|remporter))\s*:?\s*([^.!?]{4,140})/i);
  return m ? m[1].trim() : null;
}

export function parseRSS(xml, src) {
  const out = [];
  for (const block of xml.match(/<item[\s\S]*?<\/item>|<entry[\s\S]*?<\/entry>/gi) || []) {
    const tag = n => { const m = block.match(new RegExp('<' + n + '[^>]*>([\\s\\S]*?)<\\/' + n + '>', 'i')); return m ? m[1] : ''; };
    const title = strip(tag('title'));
    let link = strip(tag('link'));
    if (!link) { const m = block.match(/<link[^>]*href="([^"]+)"/i); if (m) link = decode(m[1]); }
    const desc = strip(tag('content:encoded') || tag('description') || tag('summary') || tag('content')).slice(0, 600);
    if (title && /^https:\/\//.test(link)) out.push({ title, url: link, desc, src: src.name });
  }
  return out;
}

export function parseHTML(html, src) {
  const re = new RegExp(src.match || '.');
  const byUrl = new Map();
  const generic = /^(voir|participer|lire|en savoir|d[ée]couvrir|jouer|plus|suite|>|»)/i;
  for (const m of html.matchAll(/<a\b[^>]*?href\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    let url; try { url = new URL(decode(m[1]), src.url); } catch { continue; }
    if (url.protocol !== 'https:' || !re.test(url.pathname)) continue;
    url.hash = ''; url.search = '';
    const key = url.href; const text = strip(m[2]);
    const prev = byUrl.get(key) || '';
    if (!generic.test(text) && text.length > prev.length) byUrl.set(key, text); else if (!byUrl.has(key)) byUrl.set(key, '');
  }
  return [...byUrl].map(([url, text]) => {
    const slug = url.split('/').pop().replace(/\.html?$/, '');
    const title = (text || slug.replace(/-/g, ' ')).slice(0, 160);
    return { title: title.charAt(0).toUpperCase() + title.slice(1), url, desc: '', src: src.name };
  });
}

async function fetchText(url, ms) {
  const ac = new AbortController(); const tm = setTimeout(() => ac.abort(), ms);
  try {
    const r = await fetch(url, { signal: ac.signal, headers: { 'user-agent': UA, 'accept-language': 'fr-FR,fr;q=0.9' } });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return (await r.text()).slice(0, 1_500_000);
  } finally { clearTimeout(tm); }
}

export function isSafeUrl(u) {
  try {
    const x = new URL(u);
    return x.protocol === 'https:' && !/^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|\[|0\.)/.test(x.hostname) && x.hostname.includes('.');
  } catch { return false; }
}

export async function enrich(it, deadline) {
  const left = deadline - Date.now(); if (left < 800) return it;
  try {
    const html = await fetchText(it.url, Math.min(4000, left));
    const meta = n => {
      for (const tag of html.match(/<meta\b[^>]*>/gi) || []) {
        if (!new RegExp('(?:property|name)\\s*=\\s*["\']' + n + '["\']', 'i').test(tag)) continue;
        const m = tag.match(/content\s*=\s*(["'])([\s\S]*?)\1/i); if (m) return decode(m[2]);
      }
      return '';
    };
    const og = meta('og:title'); const desc = meta('og:description') || meta('description');
    const main = html.match(/<(article|main)\b[\s\S]*?<\/\1>/i);
    const body = strip(main ? main[0] : html.slice(Math.max(0, html.search(/<body/i)))).slice(0, 25000);
    if (og && og.length > 8) it.title = og.replace(/\s*[|–-]\s*[^|–-]+$/, '').trim() || it.title;
    if (desc) it.desc = desc.slice(0, 600);
    it.end = it.end || parseFrDate(it.title + ' ' + it.desc) || parseFrDate(body);
    const c = classify(it.title + ' ' + it.desc + (main ? ' ' + body.slice(0, 6000) : ''));
    it.types = [...new Set([...(it.types || []), ...c.types])];
    if (it.achat == null) it.achat = c.achat;
  } catch { /* page injoignable : on garde l'entrée telle quelle */ }
  return it;
}

export function cleanSources(list) {
  return (Array.isArray(list) ? list : []).filter(s => s && isSafeUrl(s.url)).slice(0, 12)
    .map(s => ({ name: String(s.name || new URL(s.url).hostname).slice(0, 40), url: s.url, type: s.type === 'html' ? 'html' : 'rss', match: s.type === 'html' ? String(s.match || '.').slice(0, 120) : '' }));
}

// known : Map url -> fiche déjà connue (évite de ré-ouvrir les pages déjà analysées)
export async function collect(sources, { deadline = Date.now() + 8500, known = new Map(), max = 90, workers = 10 } = {}) {
  const errors = []; const seen = new Map();
  const res = await Promise.allSettled(sources.map(async s => {
    const txt = await fetchText(s.url, 8000);
    return s.type === 'rss' ? parseRSS(txt, s) : parseHTML(txt, s);
  }));
  res.forEach((r, i) => {
    if (r.status === 'rejected') { errors.push({ src: sources[i].name, msg: String(r.reason?.message || r.reason) }); return; }
    if (!r.value.length) errors.push({ src: sources[i].name, msg: 'aucun lien trouvé (structure du site modifiée ?)' });
    for (const it of r.value) if (!seen.has(it.url)) seen.set(it.url, it);
  });
  const items = [...seen.values()].slice(0, max).map(it => {
    const k = known.get(it.url);
    if (k && k.enriched) return { ...k, src: it.src };
    const c = classify(it.title + ' ' + it.desc);
    return { ...it, org: guessOrg(it.title), prize: guessPrize(it.title) || guessPrize(it.desc), end: parseFrDate(it.title + ' ' + it.desc), types: c.types, achat: c.achat };
  });
  const queue = items.filter(it => !it.enriched && (!it.end || !it.prize || !it.desc));
  await Promise.all(Array.from({ length: workers }, async () => {
    while (queue.length && Date.now() < deadline) { const it = queue.shift(); await enrich(it, deadline); it.enriched = true; }
  }));
  for (const it of items) { it.prize = it.prize || guessPrize(it.desc) || (it.desc ? it.desc.slice(0, 140) : null); it.org = it.org || guessOrg(it.title); }
  // Concours avec achat requis exclus
  return { items: items.filter(it => it.achat !== true), errors };
}

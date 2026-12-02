// Concoursier — fonction Netlify (facultative) : POST /api/concours {sources}
import { DEFAULT_SOURCES, collect, cleanSources } from '../../scraper.mjs';

export default async (req) => {
  const t0 = Date.now();
  let custom = [];
  if (req.method === 'POST') { try { custom = cleanSources((await req.json()).sources); } catch { /* sources par défaut */ } }
  const { items, errors } = await collect([...DEFAULT_SOURCES, ...custom], { deadline: t0 + 8500 });
  return new Response(JSON.stringify({ fetchedAt: new Date().toISOString(), ms: Date.now() - t0, items, errors }), {
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=300, s-maxage=1800', 'access-control-allow-origin': '*' }
  });
};

export const config = { path: '/api/concours' };

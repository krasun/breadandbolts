// Static assets ignore Range requests, but iPhones and Safari need them to play video and music.
// Only the media paths in wrangler.jsonc and paths without a file reach this Worker. The edge cache answers the ranges.
import {analytics, type Env} from './analytics.ts';

// The game for phones, packed at the highest setting by the build. A 404 sends the page to the plain file.
async function packed(request: Request, env: Env, url: URL) {
  const none = () => new Response('Not found', {status: 404, headers: {'Cache-Control': 'no-store'}});
  const accepts = String(request.cf?.clientAcceptEncoding ?? request.headers.get('Accept-Encoding') ?? '');
  if (!/\bbr\b/.test(accepts)) return none();
  const file = await env.ASSETS.fetch(new Request(`${url.origin}/assets/${url.pathname.slice(4)}.br`));
  if (file.status !== 200) return none();
  return new Response(file.body, {
    encodeBody: 'manual',
    headers: {
      'Content-Type': 'text/javascript; charset=utf-8',
      'Content-Encoding': 'br',
      'Cache-Control': 'public, max-age=31536000, immutable',
      Vary: 'Accept-Encoding'
    }
  });
}

export default {
  async fetch(request: Request, env: Env, ctx: Pick<ExecutionContext, 'waitUntil'>): Promise<Response> {
    const tracked = await analytics(request, env, ctx);
    if (tracked) return tracked;
    if (request.method !== 'GET' && request.method !== 'HEAD') return new Response(null, {status: 405});
    if (request.method === 'HEAD') return env.ASSETS.fetch(request);
    const url = new URL(request.url);
    if (url.pathname.startsWith('/br/')) return packed(request, env, url);
    const asset = await env.ASSETS.fetch(new Request(url.origin + url.pathname));
    // Never let a browser remember a missing file under the one-year rule for assets.
    if (asset.status === 404) return new Response('Not found', {status: 404, headers: {'Cache-Control': 'no-store'}});
    if (asset.status !== 200) return asset;
    // The tag in the key means a new file is never answered from the old one's cache entry.
    const key = `${url.origin}${url.pathname}?v=${encodeURIComponent(asset.headers.get('ETag') ?? '')}`;
    const cached = () => caches.default.match(new Request(key, {headers: request.headers}));
    const hit = await cached();
    if (hit) { ctx.waitUntil(asset.body!.cancel()); return hit }
    const headers = new Headers(asset.headers);
    headers.set('Accept-Ranges', 'bytes');
    await caches.default.put(key, new Response(asset.body, {headers}));
    return await cached() ?? env.ASSETS.fetch(new Request(url.origin + url.pathname))
  }
};

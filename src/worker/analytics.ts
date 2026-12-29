// Proxies Pirsch analytics through the game's own domain, see https://docs.pirsch.io/advanced/cf-workers.
// The access key is the PIRSCH_ACCESS_KEY secret and never reaches the browser.
export interface Env {
  ASSETS: Pick<Fetcher, 'fetch'>;
  PIRSCH_ACCESS_KEY?: string;
}
interface Endpoint {
  method: string;
  target: string;
  read: (request: Request) => object | Promise<object>;
}
const API = 'https://api.pirsch.io';
const SCRIPT = '/static/files/pa.js';
// Ad blockers look for words like "hit" and "event", so the public paths avoid them.
const ENDPOINTS: Record<string, Endpoint> = {
  '/p/pv': {method: 'GET', target: '/api/v1/hit', read: pageView},
  '/p/e': {method: 'POST', target: '/api/v1/event', read: request => request.json()},
  '/p/s': {method: 'POST', target: '/api/v1/session', read: () => ({})}
};

function pageView(request: Request) {
  const q = new URL(request.url).searchParams;
  return {
    url: q.get('url'),
    title: q.get('t'),
    referrer: q.get('ref'),
    screen_width: Number.parseInt(q.get('w') ?? '', 10) || 0,
    screen_height: Number.parseInt(q.get('h') ?? '', 10) || 0
  };
}

function visitor(request: Request) {
  const header = (name: string) => request.headers.get(name) ?? '';
  return {
    ip: header('CF-Connecting-IP'),
    user_agent: header('User-Agent'),
    accept_language: header('Accept-Language'),
    sec_ch_ua: header('Sec-CH-UA'),
    sec_ch_ua_mobile: header('Sec-CH-UA-Mobile'),
    sec_ch_ua_platform: header('Sec-CH-UA-Platform'),
    sec_ch_ua_platform_version: header('Sec-CH-UA-Platform-Version')
  };
}

const empty = (status: number) => new Response(null, {status, headers: {'Cache-Control': 'no-store'}});

async function script() {
  try {
    const answer = await fetch(API + '/pa.js', {cf: {cacheTtl: 86400}});
    if (!answer.ok) return empty(502);
    return new Response(answer.body, {headers: {'Content-Type': 'text/javascript', 'Cache-Control': 'public, max-age=86400'}});
  } catch { return empty(502) }
}

async function send(target: string, data: object, key: string) {
  try {
    const answer = await fetch(API + target, {
      method: 'POST',
      headers: {'Content-Type': 'application/json', Authorization: 'Bearer ' + key},
      body: JSON.stringify(data)
    });
    if (!answer.ok) console.error('Pirsch', target, answer.status, await answer.text());
    return answer.status;
  } catch (error) {
    console.error('Pirsch', target, error);
    return 502;
  }
}

// Answers analytics requests, and returns nothing for every other path.
export async function analytics(request: Request, env: Env, ctx: Pick<ExecutionContext, 'waitUntil'>): Promise<Response | undefined> {
  const {pathname, hostname} = new URL(request.url);
  if (pathname === SCRIPT) return request.method === 'GET' ? script() : empty(405);
  if (!Object.hasOwn(ENDPOINTS, pathname)) return;
  const {method, target, read} = ENDPOINTS[pathname];
  if (request.method !== method) return empty(405);
  if (!env.PIRSCH_ACCESS_KEY) {
    console.error('PIRSCH_ACCESS_KEY is not set, so visits are not counted');
    return empty(503);
  }
  let data: Partial<Record<string, unknown>>;
  try {
    data = {...await read(request), ...visitor(request)};
    // Only this site's own pages count.
    if (pathname !== '/p/s' && new URL(String(data.url)).hostname !== hostname) return empty(400);
  } catch { return empty(400) }
  // Finish even when the player closes the page.
  const sent = send(target, data, env.PIRSCH_ACCESS_KEY);
  ctx.waitUntil(sent);
  return empty(await sent)
}

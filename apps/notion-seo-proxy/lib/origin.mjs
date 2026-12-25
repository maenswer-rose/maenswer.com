import https from 'node:https';
import dns from 'node:dns';
import { promisify } from 'node:util';
import { brotliDecompress, gunzip, inflate } from 'node:zlib';

export const OFFICIAL_ORIGIN = 'https://www.maenswer.com';
export const ROOT_PAGE = '22b7f2e5-c6ad-80ce-9af5-f64640abaab3';
const agent = new https.Agent({
  keepAlive: true,
  maxSockets: 12,
  lookup: (_hostname, options, callback) => dns.lookup('notion2.oopy.io', options, callback),
});
const decoders = { gzip: promisify(gunzip), br: promisify(brotliDecompress), deflate: promisify(inflate) };

// The only upstream is the user's existing, public Oopy site. Never forward
// browser cookies, Authorization, arbitrary destinations or client Host headers.
export async function readOrigin(path) {
  if (!path.startsWith('/') || path.startsWith('//') || /[\r\n\0]/.test(path)) throw new Error('INVALID_PATH');
  const result = await new Promise((resolve, reject) => {
    const request = https.request({
      hostname: 'www.maenswer.com', servername: 'www.maenswer.com', agent,
      method: 'GET', path,
      headers: { Host: 'www.maenswer.com', 'Accept-Encoding': 'identity', 'Accept-Language': 'ko-KR,ko;q=0.9' },
    }, response => {
      const chunks = [];
      let size = 0;
      response.on('data', chunk => {
        size += chunk.length;
        if (size > 4_000_000) return response.destroy(new Error('UPSTREAM_TOO_LARGE'));
        chunks.push(chunk);
      });
      response.on('end', () => resolve({ status: response.statusCode || 502, headers: response.headers, body: Buffer.concat(chunks) }));
      response.on('error', reject);
    });
    // Absolute timeout also covers a stalled DNS lookup or TLS handshake.
    const timer = setTimeout(() => request.destroy(new Error('UPSTREAM_TIMEOUT')), 15000);
    timer.unref();
    request.on('close', () => clearTimeout(timer));
    request.on('error', reject);
    request.end();
  });
  const encoding = result.headers['content-encoding'];
  if (encoding && encoding !== 'identity') {
    if (!decoders[encoding]) throw new Error('UNSUPPORTED_ENCODING');
    result.body = await decoders[encoding](result.body, { maxOutputLength: 4_000_000 });
    delete result.headers['content-encoding'];
  }
  return result;
}

export function getPublicOrigin(host) {
  const name = String(host || '').toLowerCase();
  if (name === 'www.maenswer.com' || name === 'maenswer.com') return OFFICIAL_ORIGIN;
  if (/^[a-z0-9][a-z0-9.-]*\.vercel\.app$/.test(name) && name.length < 254) return `https://${name}`;
  return OFFICIAL_ORIGIN;
}

export function getRequestPath(req) {
  const incoming = new URL(req.url, OFFICIAL_ORIGIN);
  const query = req.query?.__oopy_path;
  if (Array.isArray(query) || incoming.searchParams.getAll('__oopy_path').length > 1) throw new Error('INVALID_PATH');
  const rewritten = query ?? incoming.searchParams.get('__oopy_path');
  const pathname = rewritten === null || rewritten === undefined ? incoming.pathname : `/${String(rewritten).replace(/^\/+/, '')}`;
  if (/[\r\n\0\\]/.test(pathname)) throw new Error('INVALID_PATH');
  incoming.searchParams.delete('__oopy_path');
  const normalized = new URL(pathname, OFFICIAL_ORIGIN);
  if (normalized.origin !== OFFICIAL_ORIGIN) throw new Error('INVALID_PATH');
  normalized.search = incoming.searchParams.toString();
  const result = `${normalized.pathname}${normalized.search}`;
  if (result.length > 8192) throw new Error('INVALID_PATH');
  return result;
}

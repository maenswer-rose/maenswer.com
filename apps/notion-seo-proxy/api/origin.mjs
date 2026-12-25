import https from 'node:https';
import dns from 'node:dns';

// Keep Host, SNI and certificate validation for the real public site. Resolve
// only its documented Oopy CNAME, independent of a future www DNS change.
export default function handler(req, res) {
  if (!['GET', 'HEAD'].includes(req.method)) {
    res.setHeader('Allow', 'GET, HEAD');
    return res.status(405).end();
  }
  const upstream = https.request({
    hostname: 'www.maenswer.com',
    servername: 'www.maenswer.com',
    path: '/',
    method: 'GET',
    headers: { Host: 'www.maenswer.com', 'Accept-Encoding': 'identity' },
    lookup: (_host, options, callback) => dns.lookup('notion2.oopy.io', options, callback),
    timeout: 15000,
  }, response => {
    const chunks = [];
    let bytes = 0;
    response.on('data', chunk => {
      bytes += chunk.length;
      if (bytes > 4_000_000) {
        response.destroy(new Error('UPSTREAM_TOO_LARGE'));
        return;
      }
      chunks.push(chunk);
    });
    response.on('end', () => {
      if (res.writableEnded) return;
      res.statusCode = response.statusCode || 502;
      res.setHeader('Content-Type', response.headers['content-type'] || 'text/plain; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('X-Robots-Tag', 'noindex, nofollow');
      res.setHeader('X-Maenswer-Origin-Test', 'oopy-tls-verified');
      res.end(req.method === 'HEAD' ? undefined : Buffer.concat(chunks));
    });
    response.on('error', fail);
  });
  function fail(error) {
    if (res.writableEnded) return;
    console.error('Oopy origin connection failed', error.code || error.message);
    res.statusCode = 502;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.end('The existing site could not be reached securely.');
  }
  upstream.on('timeout', () => upstream.destroy(new Error('UPSTREAM_TIMEOUT')));
  upstream.on('error', fail);
  upstream.end();
}

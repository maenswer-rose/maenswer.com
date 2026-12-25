import {readOrigin,getPublicOrigin,getRequestPath,OFFICIAL_ORIGIN} from '../lib/origin.mjs';
import {transformHtml} from '../lib/html.mjs';
import {augmentRobots,llmsText,buildSitemap} from '../lib/search.mjs';

export default async function handler(req,res) {
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('X-Maenswer-SEO','notion-oopy-v1');
  if(!['GET','HEAD'].includes(req.method)) {res.setHeader('Allow','GET, HEAD');return res.status(405).end();}
  const origin=getPublicOrigin(req.headers.host);
  if(origin!==OFFICIAL_ORIGIN)res.setHeader('X-Robots-Tag','noindex');
  let path;
  try{path=getRequestPath(req);}catch{ return res.status(400).end('Invalid path.'); }
  const pathname=new URL(path,OFFICIAL_ORIGIN).pathname;
  try {
    let body,contentType,status=200;
    if(pathname==='/llms.txt') {body=llmsText(origin);contentType='text/plain; charset=utf-8';}
    else if(pathname==='/sitemap.xml') {body=await buildSitemap(origin);contentType='application/xml; charset=utf-8';}
    else {
      const response=await readOrigin(path);
      status=response.status;
      contentType=response.headers['content-type']||'application/octet-stream';
      // Keep origin redirects and security policy. Do not manufacture successful
      // pages when Oopy denies access or returns a genuine not-found response.
      for(const name of ['content-security-policy','strict-transport-security','x-frame-options','referrer-policy'])if(response.headers[name])res.setHeader(name,response.headers[name]);
      if(response.headers.location) {
        const location=new URL(response.headers.location,OFFICIAL_ORIGIN);
        res.setHeader('Location',location.origin===OFFICIAL_ORIGIN?`${origin}${location.pathname}${location.search}${location.hash}`:location.href);
      }
      if(pathname==='/robots.txt'&&status===200) {
        body=augmentRobots(response.body.toString('utf8'),origin);contentType='text/plain; charset=utf-8';
      }else if(status===200&&contentType.includes('text/html')) {
        const transformed=transformHtml(response.body.toString('utf8'),origin);
        body=transformed.html;contentType='text/html; charset=utf-8';
        if(transformed.unresolved)console.warn('Images need manual descriptions',pathname,transformed.unresolved);
      }else body=response.body;
      if(response.headers['x-robots-tag'])res.setHeader('X-Robots-Tag',origin===OFFICIAL_ORIGIN?response.headers['x-robots-tag']:`noindex, ${response.headers['x-robots-tag']}`);
    }
    res.statusCode=status;
    res.setHeader('Content-Type',contentType);
    res.setHeader('Cache-Control',status===200?'public, max-age=0, s-maxage=60, stale-while-revalidate=60':'no-store');
    return res.end(req.method==='HEAD'?undefined:body);
  }catch(error) {
    console.error('Public Oopy response failed',error.code||error.message);
    res.statusCode=502;res.setHeader('Cache-Control','no-store');res.setHeader('Content-Type','text/plain; charset=utf-8');
    return res.end(req.method==='HEAD'?undefined:'The official page is temporarily unavailable. Please try again.');
  }
}

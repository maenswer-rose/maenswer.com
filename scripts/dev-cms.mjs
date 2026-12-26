import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import {randomBytes,createHash} from 'node:crypto';
if(process.env.VERCEL||process.env.NODE_ENV==='production')throw Error('Local development server only.');
const root=path.resolve(import.meta.dirname,'..');
const port=Number(process.env.PORT||3000);
process.env.CMS_LOCAL_DIR ||= path.join(root,'.openai/cms-local');
process.env.CMS_SESSION_SECRET ||= randomBytes(48).toString('hex');
process.env.CMS_ORIGIN ||= `http://localhost:${port}`;
const setup=process.env.CMS_DEV_SETUP_TOKEN||randomBytes(32).toString('base64url');
process.env.CMS_SETUP_TOKEN_HASH ||= createHash('sha256').update(setup).digest('hex');
const cms=(await import('../api/cms.mjs')).default;
const publicPage=(await import('../api/public.mjs')).default;
const media=(await import('../api/media.mjs')).default;
const inquiries=(await import('../api/inquiries.mjs')).default;
const onedrive=(await import('../api/onedrive.mjs')).default;
const types={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'application/javascript','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png','.woff2':'font/woff2'};
const server=http.createServer(async(req,res)=>{
  try{
    const u=new URL(req.url,process.env.CMS_ORIGIN);
    if(u.pathname==='/api/cms')return cms(req,res);
    if(u.pathname==='/api/inquiries')return inquiries(req,res);
    if(u.pathname==='/api/onedrive')return onedrive(req,res);
    if(u.pathname==='/api/media')return media(req,res);
    let view,slug;
    if(u.pathname==='/')view='home';
    if(/^\/blog\/?$/.test(u.pathname))view='list';
    if(/^\/blog\/[^/]+\/?$/.test(u.pathname)){view='article';slug=u.pathname.split('/')[2];}
    const news=u.pathname.match(/^\/news\/([^/]+)(?:\/([^/]+))?\/?$/);
    if(news){req.query={view:'news',section:news[1],...(news[2]?{entry:news[2]}:{})};return publicPage(req,res);}
    if(u.pathname==='/assets/blog-data.js')view='data';
    if(u.pathname==='/sitemap.xml')view='sitemap';
    if(u.pathname==='/feed.xml')view='feed';
    if(view){req.query={view,...(slug?{slug}:{})};return publicPage(req,res);}
    const pathname=decodeURIComponent(u.pathname),relative=pathname.endsWith('/')?pathname+'index.html':pathname;
    const file=path.resolve(root,'public','.'+relative);
    if(!file.startsWith(path.join(root,'public')+path.sep)){res.statusCode=403;return res.end();}
    const contents=await fs.readFile(file);res.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');res.end(contents);
  }catch(e){res.statusCode=e.code==='ENOENT'?404:500;res.end('페이지를 불러오지 못했습니다.');console.error(e.name);}
});
server.listen(port,'0.0.0.0',()=>console.log(`Local editor: http://localhost:${port}/admin/#setup=${setup}`));

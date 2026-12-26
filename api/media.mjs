import {streamFilm} from '../lib/video.mjs';
import {loadState,publicData} from '../lib/cms-model.mjs';
import {getMedia,CmsError} from '../lib/cms-store.mjs';
import {requireOwner} from '../lib/cms-auth.mjs';
import {query,fail} from '../lib/cms-http.mjs';
export default async function handler(req,res){
  try{
    if(req.method!=='GET'&&req.method!=='HEAD')throw new CmsError('지원하지 않는 요청입니다.',405);
    const id=query(req).get('id')||'';
    if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(id))throw new CmsError('사진을 찾지 못했습니다.',404);
    const video=query(req).get('video')==='1';
    const src='/api/media?id='+id+(video?'&video=1':''),state=await loadState();
    const referenced=publicData(state.value).posts.some(p=>p.thumbnail?.src===src||p.images?.some(i=>i.src===src));
    if(!referenced)await requireOwner(req,res);
    if(video)return await streamFilm(req,res,id);
    const bytes=await getMedia(id);if(!bytes)throw new CmsError('사진을 찾지 못했습니다.',404);
    res.statusCode=200;res.setHeader('Content-Type','image/webp');res.setHeader('Cache-Control','private, no-store');res.setHeader('X-Content-Type-Options','nosniff');res.end(req.method==='HEAD'?undefined:bytes);
  }catch(e){return fail(res,e);}
}

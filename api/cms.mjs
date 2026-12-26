import {addPart} from '../lib/video.mjs';
import {randomUUID} from 'node:crypto';
import sharp from 'sharp';
import {CmsError,putMedia,consumeLimit} from '../lib/cms-store.mjs';
import {sessionFor,owner,requireOwner,signIn,changePassword,checkToken} from '../lib/cms-auth.mjs';
import {loadState,workingData,publicData,updatePost,importPosts,normalizePost,homeTemplate,baseData} from '../lib/cms-model.mjs';
import {renderBlog} from '../lib/blog-renderer.mjs';
import {json,bodyJson,query,fail} from '../lib/cms-http.mjs';
import {loadNewsState,newsItems,newsBoards,saveNews,changeNewsDeletion} from '../lib/news-model.mjs';

export default async function handler(req,res){
  try{
    const q=query(req),action=q.get('action')||'status';
    if(req.method==='GET'&&action==='status'){
      const credentials=await owner(),session=await sessionFor(req,res);
      const authenticated=Boolean(credentials.value&&session.role==='owner'&&session.version===credentials.value.version);
      return json(res,{authenticated,setupRequired:!credentials.value,...(authenticated?{csrf:session.csrf}:{})});
    }
    if(req.method==='GET'&&action==='posts'){
      await requireOwner(req,res);const current=await loadState(),data=workingData(current.value),live=new Set(publicData(current.value).posts.map(p=>p.slug));
      return json(res,{...data,version:current.version,publishedSlugs:[...live]});
    }
    if(req.method==='GET'&&action==='news'){
      await requireOwner(req,res);const current=await loadNewsState();
      return json(res,{posts:newsItems(current.value,{admin:true}),deleted:newsItems(current.value,{admin:true,deleted:true}),boards:newsBoards,version:current.version});
    }
    if(req.method==='GET'&&action==='preview'){
      await requireOwner(req,res);const current=await loadState(),post=workingData(current.value).posts.find(p=>p.slug===q.get('slug'));
      if(!post)throw new CmsError('글을 찾지 못했습니다.',404);
      return preview(res,post);
    }
    if(req.method!=='POST')throw new CmsError('지원하지 않는 요청입니다.',405);
    const body=await bodyJson(req);
    if(action==='setup'||action==='login')return json(res,await signIn(req,res,body,action==='setup'));
    if(action==='import'||action==='import-media'){
      const bearer=String(req.headers.authorization||'').replace(/^Bearer /,'');
      if(!checkToken(bearer,process.env.CMS_AUTOMATION_TOKEN_HASH))throw new CmsError('연재 연결을 확인해 주세요.',401);
      if(action==='import-media'){
        await consumeLimit('series-media',20,3600000);
        return json(res,await uploadImage(body,'연재용 이미지 · 본문의 제작·출처 설명을 확인하세요.'));
      }
      await consumeLimit('series-import',6,3600000);
      return json(res,await importPosts(body.posts));
    }
    const session=await requireOwner(req,res,true);
    if(action==='logout'){session.destroy();return json(res,{authenticated:false});}
    if(action==='password')return json(res,await changePassword(req,res,body));
    if(action==='news-save')return json(res,await saveNews(body.post,body.version));
    if(action==='news-delete'||action==='news-restore')return json(res,await changeNewsDeletion(body.id,body.version,action==='news-restore'));
    if(action==='save'){
      if(!['save','publish','draft','unpublish'].includes(body.intent||'save'))throw new CmsError('저장 방법을 확인해 주세요.');
      return json(res,await updatePost(body.post,body.version,body.intent||'save'));
    }
    if(action==='preview')return preview(res,normalizePost(body.post));
    if(action==='video-part')return json(res,await addPart(body));
    if(action==='upload')return json(res,await uploadImage(body));
    throw new CmsError('요청한 기능을 찾지 못했습니다.',404);
  }catch(e){return fail(res,e);}
}
async function uploadImage(body,disclosure='대표가 등록한 사진'){
  if(typeof body.data!=='string'||body.data.length>2_850_000||!/^image\/(jpeg|png|webp)$/.test(body.mime||''))throw new CmsError('JPG·PNG·WebP 사진을 2MB 이하로 등록해 주세요.',413);
  const raw=Buffer.from(body.data,'base64');if(raw.length>2_100_000)throw new CmsError('사진은 2MB 이하로 등록해 주세요.',413);
  let result;try{result=await sharp(raw,{limitInputPixels:40_000_000,animated:false}).rotate().resize({width:2000,height:2000,fit:'inside',withoutEnlargement:true}).webp({quality:86}).toBuffer({resolveWithObject:true});}catch{throw new CmsError('읽을 수 없는 사진입니다. JPG·PNG·WebP 사진을 선택해 주세요.');}
  const id=randomUUID();await putMedia(id,result.data);
  return {src:`/api/media?id=${id}`,width:result.info.width,height:result.info.height,alt:String(body.alt||'대표가 등록한 사진').slice(0,400),caption:String(body.caption||'').slice(0,1000),disclosure,kind:'photo',placement:'hero'};
}
function preview(res,post){
  const candidate={...post,status:'draft',dateModified:post.dateModified||new Date().toISOString()};
  const page=renderBlog({...baseData,posts:[candidate]},homeTemplate,{includeDrafts:true}).get(`blog/${post.slug}/index.html`);
  res.statusCode=200;res.setHeader('Content-Type','text/html; charset=utf-8');res.setHeader('Cache-Control','private, no-store');res.setHeader('X-Robots-Tag','noindex, nofollow');res.setHeader('Referrer-Policy','no-referrer');res.end(page);
}

import fs from 'node:fs';
import {CmsError,readJson,writeJson} from './cms-store.mjs';

export const baseData=JSON.parse(fs.readFileSync(new URL('../content/blog-posts.json',import.meta.url),'utf8'));
export const homeTemplate=fs.readFileSync(new URL('../public/index.html',import.meta.url),'utf8');
export const escapeHtml=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const slugPattern=/^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const text=(v,max=20000)=>{if(typeof v!=='string'||v.length>max)throw new CmsError('글의 입력 형식이나 길이를 확인해 주세요.');return v.trim();};
const array=(v,max=100)=>{if(!Array.isArray(v)||v.length>max)throw new CmsError('글의 항목 수를 확인해 주세요.');return v;};
const https=v=>{try{return new URL(v).protocol==='https:';}catch{return false;}};
export function validImageSrc(v){return typeof v==='string'&&!v.includes('..')&&!/[\s<>"'\\]/.test(v)&&(/^\/assets\/[A-Za-z0-9_./-]+$/.test(v)||/^\/api\/media\?id=[a-f0-9-]{36}$/.test(v));}
function normalizeImage(image,placements){
  const x={...image};
  const valid=x.kind==='video'?/^\/api\/media\?id=[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}&video=1$/.test(x.src):validImageSrc(x.src)&&['photo','card','cover'].includes(x.kind);
  if(!valid||!placements.has(x.placement))throw new CmsError('사진 또는 영상의 경로나 배치 위치를 확인해 주세요.');
  x.alt=text(x.alt,400);x.caption=text(x.caption??'',1000);x.disclosure=text(x.disclosure||(x.kind==='video'?'':'대표가 등록한 이미지'),500);
  if(!x.alt)throw new CmsError('사진 또는 영상 설명을 입력해 주세요.');
  if(!Number.isInteger(x.width)||!Number.isInteger(x.height)||x.width<1||x.height<1||x.width>20000||x.height>20000)throw new CmsError('사진 크기를 확인해 주세요.');
  if(x.sourcePage&&!https(x.sourcePage))throw new CmsError('사진 출처는 https 주소로 입력해 주세요.');
  if(x.sourceLabel)x.sourceLabel=text(x.sourceLabel,1000);
  return x;
}
export function normalizePost(input){
  if(!input||typeof input!=='object')throw new CmsError('글을 찾지 못했습니다.');
  const p=structuredClone(input);
  p.slug=text(p.slug,100);if(!slugPattern.test(p.slug))throw new CmsError('글 주소는 영문 소문자·숫자·하이픈으로 입력해 주세요.');
  const category=baseData.categories.find(c=>c.id===p.category);
  if(!category?.topics.some(t=>t.id===p.topic))throw new CmsError('카테고리와 주제를 선택해 주세요.');
  for(const key of ['title','description','lede','inquiry','takeaway'])p[key]=text(p[key]||'',key==='title'?200:3000);
  if(!p.title||!p.description)throw new CmsError('제목과 요약을 입력해 주세요.');
  p.sections=array(p.sections,30).map((s,i)=>{
    const x={...s,id:text(s.id||`section-${i+1}`,80),title:text(s.title||'',200)};
    if(!/^[a-zA-Z0-9-]+$/.test(x.id)||!x.title)throw new CmsError('본문의 소제목을 입력해 주세요.');
    x.paragraphs=array(s.paragraphs||[],80).map(v=>text(v));
    if(s.bullets)x.bullets=array(s.bullets,50).map(v=>text(v,3000));
    if(s.template)x.template=text(s.template,5000);
    if(s.table){const columns=array(s.table.columns,12).map(v=>text(v,500));const rows=array(s.table.rows,60).map(r=>array(r,12).map(v=>text(v,3000)));if(rows.some(r=>r.length!==columns.length))throw new CmsError('표의 열 수를 맞춰 주세요.');x.table={columns,rows};}
    if(s.refs)x.refs=array(s.refs,20).map(n=>Number(n));
    return x;
  });
  if(!p.sections.length||new Set(p.sections.map(s=>s.id)).size!==p.sections.length)throw new CmsError('본문을 한 개 이상 입력하고 소제목을 구분해 주세요.');
  const placements=new Set(['hero',...p.sections.map(s=>s.id)]);
  p.images=array(p.images||[],80).map(i=>normalizeImage(i,placements));
  if(p.thumbnail)p.thumbnail=normalizeImage({...p.thumbnail,placement:'hero',kind:'cover'},placements);
  p.tags=[...new Set(array(p.tags||[],10).map(v=>text(v,50).replace(/^#/,'')))].filter(Boolean);
  p.sources=array(p.sources||[],30).map(s=>{if(!https(s.url))throw new CmsError('자료 출처는 https 주소로 입력해 주세요.');return {title:text(s.title,500),url:s.url,note:text(s.note||'',3000)};});
  if(p.sections.some(s=>s.refs?.some(n=>!Number.isInteger(n)||n<1||n>p.sources.length)))throw new CmsError('본문의 출처 번호를 확인해 주세요.');
  p.faq=array(p.faq||[],20).map(f=>({question:text(f.question,500),answer:text(f.answer,5000)}));
  for(const key of ['editorialNote','operatorNote','experienceBasis','regionalNote'])if(p[key])p[key]=text(p[key],5000);
  p.relatedSlugs=array(p.relatedSlugs||[],20).filter(s=>typeof s==='string'&&slugPattern.test(s));
  p.status=p.status==='published'?'published':'draft';
  return p;
}
export async function loadState(){const r=await readJson('cms/posts.json');return {...r,value:r.value||{schema:1,records:{}}};}
export function publicData(state){
  const bySlug=new Map(baseData.posts.map(p=>[p.slug,p.status==='published'?p:null]));
  for(const [slug,record] of Object.entries(state.records))bySlug.set(slug,record.published||null);
  return {...baseData,posts:[...bySlug.values()].filter(Boolean)};
}
export function workingData(state){
  const bySlug=new Map(baseData.posts.map(p=>[p.slug,p]));
  for(const [slug,r] of Object.entries(state.records))bySlug.set(slug,r.draft||r.published);
  return {...baseData,posts:[...bySlug.values()].filter(Boolean)};
}
export async function updatePost(input,version,intent='save'){
  const current=await loadState();
  if(version!==current.version)throw new CmsError('다른 곳에서 수정되었습니다. 최신 글을 다시 불러와 주세요.',409);
  const post=normalizePost(input),old=current.value.records[post.slug];
  const base=baseData.posts.find(p=>p.slug===post.slug);
  let published=old?old.published:(base?.status==='published'?base:null);
  const now=new Date().toISOString();post.dateModified=now;
  if(intent==='publish'||(intent==='save'&&published)){
    post.status='published';post.datePublished=published?.datePublished||now;published=structuredClone(post);
  }else{post.status='draft';}
  if(intent==='unpublish')published=null;
  const revision=(old?.revision||0)+1;
  current.value.records[post.slug]={draft:post,published,revision,updatedAt:now};
  const nextVersion=await writeJson('cms/posts.json',current.value,current.version);
  return {post,version:nextVersion,revision,published:Boolean(published)};
}
export async function importPosts(inputs){
  if(!Array.isArray(inputs)||inputs.length<1||inputs.length>2)throw new CmsError('연재 글을 한 편 또는 두 편 보내 주세요.');
  const posts=inputs.map(normalizePost);
  if(posts.length===1&&!['story','mindset','space'].includes(posts[0].category))throw new CmsError('자동 연재는 대표스토리·사업가의 태도·공간 글만 지원합니다.');
  if(posts.length===2&&(new Set(posts.map(p=>p.category)).size!==2||!posts.some(p=>p.category==='story')||!posts.some(p=>p.category==='mindset')||new Set(posts.map(p=>p.slug)).size!==2))throw new CmsError('두 편을 보낼 때는 대표스토리와 사업가의 태도를 한 편씩 보내 주세요.');
  for(let attempt=0;attempt<3;attempt++){
    const state=await loadState(),added=[],skipped=[],now=new Date().toISOString();
    for(const p of posts){
      if(state.value.records[p.slug]||baseData.posts.some(x=>x.slug===p.slug)){skipped.push(p.slug);continue;}
      if(!p.images.length||!p.sources.length)throw new CmsError('자동 연재에는 대표 이미지와 실제 근거를 포함해 주세요.');
      p.status='published';p.datePublished=now;p.dateModified=now;
      state.value.records[p.slug]={draft:p,published:structuredClone(p),revision:1,updatedAt:now,origin:'daily-series'};added.push(p.slug);
    }
    if(!added.length)return {added,skipped,version:state.version};
    try{const version=await writeJson('cms/posts.json',state.value,state.version);return {added,skipped,version};}catch(e){if(e.status!==409||attempt===2)throw e;}
  }
}

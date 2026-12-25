import {randomUUID} from 'node:crypto';
import {siteOrigin} from './site-config.mjs';
import serviceFaq from '../content/service-faq.json' with {type:'json'};
import {CmsError,readJson,writeJson} from './cms-store.mjs';

export const newsBoards=[
  {id:'notices',label:'공지사항',categories:[{id:'operation',label:'운영 안내'},{id:'holiday',label:'휴무 안내'},{id:'service',label:'서비스 변경'},{id:'general',label:'기타 공지'}]},
  {id:'faq',label:'자주 묻는 질문',categories:[{id:'virtual',label:'비상주 서비스'},{id:'coworking',label:'공유오피스'},{id:'common',label:'공통 안내'}]},
  {id:'events',label:'교육·행사 안내',categories:[{id:'education',label:'교육·강의'},{id:'seminar',label:'특강·세미나'},{id:'event',label:'행사·모집'},{id:'closed',label:'마감 안내'}]}
];
export const faqMetadata={reviewedAt:serviceFaq.reviewedAt,rankingBasis:serviceFaq.rankingBasis};
const seedDate=serviceFaq.reviewedAt+'T00:00:00+09:00';
export const initialNews=serviceFaq.items.map(item=>({id:item.id,board:'faq',category:item.category,title:item.question,body:item.answer.join('\n\n'),status:'published',pinned:false,sortOrder:item.rank,keywords:item.keywords,guideSlug:item.guideSlug,sources:item.sources.map(id=>serviceFaq.sources[id]),createdAt:seedDate,publishedAt:seedDate,updatedAt:seedDate}));
export const validNewsId=id=>typeof id==='string'&&id.length<=100&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id);
export function newsUrl(post){return post.board==='faq'?'/news/faq/#faq-'+post.id:`/news/${post.board}/${post.id}/`;}
export function categoryLabel(post){return newsBoards.find(b=>b.id===post.board)?.categories.find(c=>c.id===post.category)?.label||'안내';}
export function orderNews(posts,board){return [...posts].filter(post=>!board||post.board===board).sort((a,b)=>{
  if(a.board==='notices'&&b.board==='notices'&&a.pinned!==b.pinned)return Number(b.pinned)-Number(a.pinned);
  if(a.board==='faq'&&b.board==='faq'&&a.sortOrder!==b.sortOrder)return a.sortOrder-b.sortOrder;
  return String(b.publishedAt||b.updatedAt).localeCompare(String(a.publishedAt||a.updatedAt))||a.id.localeCompare(b.id);
});}
export async function loadNewsState(){const state=await readJson('cms/news.json');return {...state,value:state.value||{schema:1,records:{}}};}
export function newsItems(state={schema:1,records:{}},{admin=false,deleted=false}={}){
  const records=new Map(initialNews.map(post=>[post.id,{post,deletedAt:null}]));
  for(const [id,record] of Object.entries(state.records||{}))records.set(id,record);
  return [...records.values()].filter(record=>admin?(deleted?Boolean(record.deletedAt):!record.deletedAt):!record.deletedAt&&record.post.status==='published').map(record=>({...record.post,...(admin?{deletedAt:record.deletedAt||null,revision:record.revision||0}:{})}));
}
const text=(value,name,max,required=false)=>{
  if(typeof value!=='string'||value.length>max)throw new CmsError(name+'의 입력 길이와 형식을 확인해 주세요.');
  const result=value.trim();if(required&&!result)throw new CmsError(name+'을 입력해 주세요.');return result;
};
export function normalizeNews(input,old){
  if(!input||typeof input!=='object'||Array.isArray(input))throw new CmsError('글의 입력 형식을 확인해 주세요.');
  const board=newsBoards.find(b=>b.id===input.board);
  if(!board||!board.categories.some(c=>c.id===input.category))throw new CmsError('게시판과 카테고리를 선택해 주세요.');
  if(!['draft','published'].includes(input.status))throw new CmsError('공개 상태를 선택해 주세요.');
  if(typeof input.pinned!=='boolean'||(input.pinned&&board.id!=='notices'))throw new CmsError('상단 고정은 공지사항에만 사용할 수 있습니다.');
  const sortOrder=input.sortOrder??old?.sortOrder??9999;
  if(!Number.isInteger(sortOrder)||sortOrder<1||sortOrder>9999)throw new CmsError('질문 순서는 1~9999 사이의 숫자로 입력해 주세요.');
  return {...old,id:old?.id||randomUUID(),board:board.id,category:input.category,title:text(input.title,'제목',200,true),body:text(input.body,'본문',40000,true),status:input.status,pinned:input.pinned,sortOrder};
}
export async function saveNews(input,version){
  const state=await loadNewsState();if(state.version!==version)throw new CmsError('다른 곳에서 수정되었습니다. 최신 목록을 다시 불러와 주세요.',409);
  let old;
  if(input?.id){if(!validNewsId(input.id))throw new CmsError('글 주소를 확인해 주세요.');old=newsItems(state.value,{admin:true}).find(p=>p.id===input.id);if(!old)throw new CmsError('글을 찾지 못했습니다. 삭제한 글은 삭제한 글 목록에서 복원해 주세요.',404);}
  const post=normalizeNews(input,old),now=new Date().toISOString();
  delete post.deletedAt;delete post.revision;
  post.createdAt=old?.createdAt||now;post.updatedAt=now;
  post.publishedAt=old?.publishedAt||(post.status==='published'?now:null);
  const revision=(state.value.records[post.id]?.revision||0)+1;
  state.value.records[post.id]={post,deletedAt:null,revision};
  const next=await writeJson('cms/news.json',state.value,state.version);return {post,version:next,revision};
}
export async function changeNewsDeletion(id,version,restore=false){
  if(!validNewsId(id))throw new CmsError('글 주소를 확인해 주세요.');
  const state=await loadNewsState();if(state.version!==version)throw new CmsError('다른 곳에서 수정되었습니다. 최신 목록을 다시 불러와 주세요.',409);
  const post=newsItems(state.value,{admin:true,deleted:restore}).find(p=>p.id===id);
  if(!post)throw new CmsError('글을 찾지 못했습니다.',404);
  const now=new Date().toISOString();delete post.deletedAt;delete post.revision;
  // Restoring always returns a private draft; publication is an explicit save.
  if(restore)post.status='draft';post.updatedAt=now;
  const revision=(state.value.records[id]?.revision||0)+1;
  state.value.records[id]={post,deletedAt:restore?null:now,revision};
  const next=await writeJson('cms/news.json',state.value,state.version);return {id,version:next,deleted:!restore};
}
export function addNewsSitemap(xml,posts){
  const escape=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  const entries=posts.filter(post=>post.board!=='faq').map(post=>`<url><loc>${siteOrigin}${escape(newsUrl(post))}</loc><lastmod>${post.updatedAt.slice(0,10)}</lastmod></url>`).join('');
  return xml.replace('</urlset>',entries+'</urlset>');
}

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import {randomBytes,createHash} from 'node:crypto';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';

test('news writes require the owner; publication, categories, pinning, conflicts and recoverable deletion work end to end',async()=>{
  const temp=await fs.mkdtemp(path.join(os.tmpdir(),'maenswer-news-test-'));
  const setup=randomBytes(32).toString('hex'),automation=randomBytes(32).toString('hex');
  process.env.CMS_LOCAL_DIR=temp;process.env.CMS_SESSION_SECRET=randomBytes(48).toString('hex');
  process.env.CMS_SETUP_TOKEN_HASH=createHash('sha256').update(setup).digest('hex');process.env.CMS_AUTOMATION_TOKEN_HASH=createHash('sha256').update(automation).digest('hex');
  const cms=(await import('../api/cms.mjs')).default,pub=(await import('../api/public.mjs')).default;
  const server=http.createServer((req,res)=>req.url.startsWith('/api/cms')?cms(req,res):pub(req,res));
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const origin=`http://127.0.0.1:${server.address().port}`;process.env.CMS_ORIGIN=origin;
  let cookie='',csrf='';
  async function request(action,body,{auth=true,headers={}}={}){
    const res=await fetch(origin+'/api/cms?action='+action,{method:body?'POST':'GET',headers:{...(auth&&cookie?{cookie}:{}),...(body?{'Content-Type':'application/json',Origin:origin,...(auth?{'X-CMS-CSRF':csrf}:{})}:{}),...headers},body:body?JSON.stringify(body):undefined});
    if(res.headers.get('set-cookie'))cookie=res.headers.get('set-cookie').split(';')[0];
    return {status:res.status,body:await res.json()};
  }
  const publicPage=async(section,id)=>{const res=await fetch(origin+'/?view=news&section='+section+(id?'&entry='+id:''));return {status:res.status,html:await res.text()};};
  const post={board:'notices',category:'holiday',title:'테스트 중요 공지',body:'운영 안내를 확인해 주세요.\n\n<script>alert("x")</script>',status:'published',pinned:true,sortOrder:1};
  try{
    for(const action of ['news','news-save','news-delete','news-restore'])assert.equal((await request(action,action==='news'?null:{post,id:'missing',version:'initial'},{auth:false})).status,401,action);
    assert.equal((await request('news-save',{post,version:'initial'},{auth:false,headers:{Authorization:'Bearer '+automation}})).status,401);
    const before=await publicPage('faq');assert.equal(before.status,200);assert.equal((before.html.match(/class="faq-item"/g)||[]).length,20);
    const signed=await request('setup',{setupToken:setup,password:'News test password 2026!'});assert.equal(signed.status,200);csrf=signed.body.csrf;
    let state=(await request('news')).body;assert.equal(state.posts.length,20);assert.equal(state.deleted.length,0);
    for(const [headers,expected] of [[{'X-CMS-CSRF':'wrong'},403],[{Origin:'https://invalid.example'},403],[{'Content-Type':'text/plain'},415]])assert.equal((await request('news-save',{post,version:state.version},{headers})).status,expected);
    const first=await request('news-save',{post,version:state.version});assert.equal(first.status,200);const id=first.body.post.id;
    assert.equal((await request('news-save',{post:{...post,title:'다른 수정'},version:state.version})).status,409);
    state=(await request('news')).body;
    const normal=await request('news-save',{post:{...post,title:'새로운 일반 공지',pinned:false,body:'최근 일반 안내'},version:state.version});assert.equal(normal.status,200);
    const listing=await publicPage('notices');assert.ok(listing.html.indexOf('테스트 중요 공지')<listing.html.indexOf('새로운 일반 공지'));
    const detail=await publicPage('notices',id);assert.equal(detail.status,200);assert.ok(detail.html.includes('&lt;script&gt;'));assert.ok(!detail.html.includes('<script>alert("x")</script>'));assert.ok(detail.html.includes('https://pf.kakao.com/_xaIexjxb'));assert.ok(detail.html.includes('https://talk.naver.com/ct/wc6adn?frm=pmd'));assert.ok(detail.html.includes('tel:0647237000'));
    state=(await request('news')).body;let editable=state.posts.find(p=>p.id===id);
    const modified=await request('news-save',{post:{...editable,category:'operation',title:'수정한 공지'},version:state.version});assert.equal(modified.status,200);assert.equal((await publicPage('notices',id)).html.includes('수정한 공지'),true);
    assert.equal((await request('news-delete',{id,version:state.version})).status,409);
    state=(await request('news')).body;
    const draft=await request('news-save',{post:{...post,title:'비공개 원고만의 문장',pinned:false,status:'draft'},version:state.version});assert.equal(draft.status,200);assert.equal((await publicPage('notices',draft.body.post.id)).status,404);assert.ok(!(await publicPage('notices')).html.includes('비공개 원고만의 문장'));
    state=(await request('news')).body;
    const event=await request('news-save',{post:{...post,board:'events',category:'seminar',title:'테스트 교육 행사',body:'교육 일정 안내',pinned:false},version:state.version});assert.equal(event.status,200);assert.ok((await publicPage('events')).html.includes('테스트 교육 행사'));
    state=(await request('news')).body;
    const sitemap=await (await fetch(origin+'/?view=sitemap')).text();assert.ok(sitemap.includes('/news/notices/'+id+'/'));assert.ok(sitemap.includes('/news/events/'+event.body.post.id+'/'));assert.ok(!sitemap.includes(draft.body.post.id));
    assert.equal((await request('news-save',{post:{...post,board:'events',category:'seminar'},version:state.version})).status,400);
    assert.equal((await request('news-save',{post:{...post,category:'not-a-category'},version:state.version})).status,400);
    assert.equal((await request('news-save',{post:{...post,id:'constructor'},version:state.version})).status,404);
    assert.equal((await request('news-delete',{id,version:state.version})).status,200);assert.equal((await publicPage('notices',id)).status,404);assert.ok(!(await publicPage('notices')).html.includes('수정한 공지'));
    state=(await request('news')).body;assert.equal(state.deleted.length,1);assert.equal(state.deleted[0].title,'수정한 공지');
    assert.equal((await request('news-restore',{id,version:state.version})).status,200);assert.equal((await publicPage('notices',id)).status,404);
    state=(await request('news')).body;assert.equal(state.posts.find(p=>p.id===id).status,'draft');
    const addedFaq=await request('news-save',{post:{board:'faq',category:'common',title:'새 질문을 작성할 수 있나요?',body:'새 질문 답변입니다.',status:'published',pinned:false,sortOrder:21},version:state.version});assert.equal(addedFaq.status,200);assert.equal(((await publicPage('faq')).html.match(/class="faq-item"/g)||[]).length,21);
    state=(await request('news')).body;await request('news-delete',{id:addedFaq.body.post.id,version:state.version});state=(await request('news')).body;
    const faq=state.posts.find(p=>p.board==='faq');
    assert.equal((await request('news-save',{post:{...faq,title:'관리자가 수정한 질문',body:'관리자가 수정한 답변',category:'common'},version:state.version})).status,200);
    let faqs=await publicPage('faq');assert.ok(faqs.html.includes('관리자가 수정한 질문'));assert.ok(faqs.html.includes('관리자가 수정한 답변'));assert.ok(faqs.html.includes('공통 안내'));
    state=(await request('news')).body;assert.equal((await request('news-delete',{id:faq.id,version:state.version})).status,200);
    faqs=await publicPage('faq');assert.equal((faqs.html.match(/class="faq-item"/g)||[]).length,19);assert.ok(!faqs.html.includes('관리자가 수정한 질문'));
    const schema=JSON.parse(faqs.html.match(/data-faq-schema>(.*?)<\/script>/s)[1]);assert.equal(schema.mainEntity.length,19);
    const persisted=JSON.parse(await fs.readFile(path.join(temp,'cms/news.json'),'utf8'));assert.ok(persisted.records[faq.id].deletedAt);assert.equal(persisted.records[id].post.status,'draft');
    assert.equal((await publicPage('notices','missing')).status,404);assert.equal((await publicPage('faq',faq.id)).status,404);
    await request('logout',{});assert.equal((await request('news')).status,401);assert.equal((await request('news-delete',{id,version:'initial'})).status,401);
  }finally{await new Promise(resolve=>server.close(resolve));await fs.rm(temp,{recursive:true,force:true});}
});

test('production build removes static news so live owner edits cannot be shadowed',async()=>{
  const root=path.resolve(import.meta.dirname,'..'),temp=await fs.mkdtemp(path.join(os.tmpdir(),'maenswer-news-build-'));
  try{
    for(const dir of ['scripts','lib','content','public','design'])await fs.cp(path.join(root,dir),path.join(temp,dir),{recursive:true});
    await fs.symlink(path.join(root,'node_modules'),path.join(temp,'node_modules'),'dir');
    await promisify(execFile)(process.execPath,['scripts/build-blog.mjs'],{cwd:temp,env:{...process.env,CMS_DEPLOY_RUNTIME:'1'}});
    await assert.rejects(fs.access(path.join(temp,'public/news')));
    await fs.access(path.join(temp,'public/admin/news/index.html'));await fs.access(path.join(temp,'public/assets/news-admin.js'));await fs.access(path.join(temp,'public/assets/faq.js'));
  }finally{await fs.rm(temp,{recursive:true,force:true});}
});

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import {createHash,randomBytes} from 'node:crypto';

test('consultation submissions persist privately, require consent, deduplicate, export safely and stay owner-only',async()=>{
  const temp=await fs.mkdtemp(path.join(os.tmpdir(),'maenswer-inquiries-')),setup=randomBytes(24).toString('hex');
  process.env.CMS_LOCAL_DIR=temp;process.env.CMS_SESSION_SECRET=randomBytes(48).toString('hex');process.env.CMS_SETUP_TOKEN_HASH=createHash('sha256').update(setup).digest('hex');process.env.CRON_SECRET=randomBytes(32).toString('hex');
  for(const key of ['SOLAPI_API_KEY','SOLAPI_API_SECRET','SOLAPI_FROM','INQUIRY_SMS_TO'])delete process.env[key];
  const inquiry=(await import('../api/inquiries.mjs')).default,cms=(await import('../api/cms.mjs')).default;
  const model=await import('../lib/inquiry-model.mjs');
  const server=http.createServer((req,res)=>req.url.startsWith('/api/cms')?cms(req,res):inquiry(req,res));
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const origin=`http://127.0.0.1:${server.address().port}`;process.env.CMS_ORIGIN=origin;
  let cookie='',csrf='';
  const base={service:'비상주오피스',name:'테스트 신청자',phone:'01000000000',company:'테스트 업체',email:'test@example.com',contactTime:'직접 입력',contactTimeDetail:'평일 오후 4시 이후',preferredChannel:'전화',message:'=1+1',details:{industry:'전자상거래 소매업',businessType:'개인',registrationPurpose:'신규등록',permitRequired:'확인 필요',authorityChecked:'확인 완료',authorityName:'테스트 관할기관',authorityDate:'2026-01-01',authorityResult:'등록 가능 여부 확인, 조건 "기록"'},consent:true,noticeAccepted:true,source:'연동 테스트'};
  async function request(action,body,{auth=true,headers={},route='inquiries',raw}={}){
    const res=await fetch(origin+'/api/'+route+'?action='+action,{method:body!==undefined||raw!==undefined?'POST':'GET',headers:{...(auth&&cookie?{cookie}:{}),...(body!==undefined||raw!==undefined?{'Content-Type':'application/json',Origin:origin,...(auth?{'X-CMS-CSRF':csrf}:{})}:{}),...headers},body:raw??(body!==undefined?JSON.stringify(body):undefined)});
    if(res.headers.get('set-cookie'))cookie=res.headers.get('set-cookie').split(';')[0];const isJson=res.headers.get('content-type')?.includes('application/json');return {status:res.status,headers:res.headers,body:isJson?await res.json():await res.text()};
  }
  const challenge=async()=>(await request('challenge',undefined,{auth:false})).body.challenge;
  try{
    for(const action of ['list','detail&id=missing','export','status'])assert.equal((await request(action,undefined,{auth:false})).status,401,action);
    const token=await challenge();assert.ok(token.signature);assert.equal((await request('submit',{challenge:token,values:{...base,consent:false}},{auth:false})).status,400);
    assert.equal((await request('submit',{challenge:token,values:{...base,noticeAccepted:false}},{auth:false})).status,400);
    assert.equal((await request('submit',{challenge:token,values:base,website:'bot.example'},{auth:false})).status,400);
    assert.equal((await request('submit',{challenge:{...token,signature:'0'.repeat(64)},values:base},{auth:false})).status,400);
    assert.equal((await request('submit',{challenge:token,values:base},{auth:false,headers:{Origin:'https://other.example'}})).status,403);
    assert.equal((await request('submit',{challenge:token,values:base},{auth:false,headers:{'Content-Type':'text/plain'}})).status,403);
    assert.equal((await request('submit',undefined,{auth:false,raw:JSON.stringify({huge:'x'.repeat(33000)})})).status,413);
    const saved=await request('submit',{challenge:token,values:base},{auth:false});assert.equal(saved.status,201);assert.deepEqual(Object.keys(saved.body).sort(),['accepted','createdAt','id']);
    assert.equal((await request('submit',{challenge:token,values:base},{auth:false})).status,200);
    assert.equal((await request('submit',{challenge:token,values:{...base,message:'다른 내용'}},{auth:false})).status,409);
    assert.equal((await model.allInquiries()).length,1);
    const rawState=JSON.parse(await fs.readFile(path.join(temp,model.recordKey(saved.body.id)),'utf8')),record=rawState.records[saved.body.id];
    assert.equal(record.fields.details.authorityName,'테스트 관할기관');assert.equal(record.fields.contactTimeDetail,'평일 오후 4시 이후');assert.equal(record.notification.sms,'not_configured');assert.equal(new Date(record.expiresAt).getUTCFullYear(),new Date(record.createdAt).getUTCFullYear()+1);
    const signed=await request('setup',{setupToken:setup,password:'Inquiry test password 2026!'},{route:'cms'});assert.equal(signed.status,200);csrf=signed.body.csrf;
    const all=await request('list');assert.equal(all.body.total,1);assert.equal(all.body.items[0].name,base.name);assert.match(all.headers.get('cache-control'),/no-store/);
    assert.equal((await request('status')).body.smsConfigured,false);
    const detail=(await request('detail&id='+saved.body.id)).body.record;
    const changes={status:'상담 진행',assignee:'담당자',lastContactDate:'2026-01-01',notes:'상담 내용 기록',completed:true,authorityChecked:'확인 중',authorityName:'제주시청 테스트 부서',authorityDate:'2026-01-01',authorityResult:'추가 확인 예정'};
    assert.equal((await request('save',{id:detail.id,revision:detail.revision,changes},{headers:{'X-CMS-CSRF':'wrong'}})).status,403);
    const updated=await request('save',{id:detail.id,revision:detail.revision,changes});assert.equal(updated.status,200);assert.equal(updated.body.record.revision,2);assert.equal(updated.body.record.fields.details.authorityName,'제주시청 테스트 부서');
    assert.equal(updated.body.record.completed,true);assert.ok(!Number.isNaN(Date.parse(updated.body.record.completedAt)));
    assert.equal((await request('save',{id:detail.id,revision:2,changes:{completed:'true'}})).status,400);
    assert.equal((await request('save',{id:detail.id,revision:detail.revision,changes})).status,409);
    assert.equal((await request('list&service='+encodeURIComponent('공유오피스'))).body.total,0);
    assert.equal((await request('list&search='+encodeURIComponent('테스트 업체'))).body.total,1);
    assert.equal((await request('list&search='+encodeURIComponent(saved.body.id.replace('lead_','').slice(0,17)))).body.total,1);
    const csv=await request('export');assert.equal(csv.status,200);assert.match(csv.headers.get('content-type'),/text\/csv/);assert.ok(csv.body.includes('"관할기관명","확인일자","확인결과메모"'));assert.ok(csv.body.includes('"\'=1+1"'));assert.ok(csv.body.includes('010-0000-0000'));assert.ok(csv.body.includes('제주시청 테스트 부서'));
    const simple=model.normalizeInquiry({...base,service:'공유오피스',details:{people:'3',authorityName:'수집하지 않을 값'},noticeAccepted:false});assert.equal(simple.details.people,3);assert.equal(simple.details.authorityName,undefined);assert.equal(simple.noticeAccepted,false);
    const sameBucket=[];while(sameBucket.length<4){const c=model.createChallenge();if(c.nonce[0]==='a')sameBucket.push(model.verifyChallenge(c));}
    await Promise.all(sameBucket.map(id=>model.createInquiry(id,simple)));assert.equal((await model.allInquiries()).length,5);
    const locked=await challenge(),lockedId=model.verifyChallenge(locked),lock=path.join(temp,model.recordKey(lockedId))+'.lock';await fs.mkdir(path.dirname(lock),{recursive:true});await fs.writeFile(lock,'');
    try{assert.equal((await request('submit',{challenge:locked,values:base},{auth:false})).status,409);assert.ok(!(await model.allInquiries()).some(r=>r.id===lockedId));}finally{await fs.unlink(lock);}
    const oldTime=new Date('2024-02-29T12:00:00.000Z'),oldToken=model.createChallenge(oldTime.getTime()),oldId=model.verifyChallenge(oldToken,oldTime.getTime()),old=await model.createInquiry(oldId,simple,oldTime);assert.equal(old.record.expiresAt,'2025-02-28T12:00:00.000Z');
    assert.equal((await request('cleanup',undefined,{auth:false})).status,401);
    const purged=await request('cleanup',undefined,{auth:false,headers:{Authorization:'Bearer '+process.env.CRON_SECRET}});assert.equal(purged.status,200);assert.equal(purged.body.removed,1);
    const expired=JSON.parse(await fs.readFile(path.join(temp,model.recordKey(oldId)),'utf8'));assert.equal(expired.records[oldId],undefined);
    assert.equal((await request('delete',{id:detail.id,revision:2})).status,200);assert.equal((await request('detail&id='+detail.id)).status,404);
    assert.equal((await request('logout',{}, {route:'cms'})).status,200);assert.equal((await request('list')).status,401);
  }finally{await new Promise(resolve=>server.close(resolve));await fs.rm(temp,{recursive:true,force:true});}
});

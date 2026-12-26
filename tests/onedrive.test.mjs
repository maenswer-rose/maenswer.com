import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import {randomBytes,createHash} from 'node:crypto';
import {zipSync,unzipSync,strToU8,strFromU8} from 'fflate';
import {DOMParser} from '@xmldom/xmldom';
import {mergeInquiryWorkbook} from '../lib/inquiry-xlsx.mjs';
import {csvHeaders,normalizeInquiry} from '../lib/inquiry-model.mjs';
import {graphClient,sharedToken,OneDriveError} from '../lib/onedrive-graph.mjs';
import {readJson,writeJson} from '../lib/cms-store.mjs';
import {connectionKey,changeConnection,sealPrivate,unsealPrivate} from '../lib/onedrive-store.mjs';
import {runOneDriveSync,oneDriveStatus} from '../lib/onedrive-sync.mjs';
import {makeOneDriveHandler} from '../api/onedrive.mjs';
const ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main',escape=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const col=n=>n<27?String.fromCharCode(n+64):'A'+String.fromCharCode(n+38);
function fixture(){return Buffer.from(zipSync({'xl/workbook.xml':strToU8(`<workbook xmlns="${ns}" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="상담접수" sheetId="1" r:id="rId1"/><sheet name="신청서문안" sheetId="2" r:id="rId2"/></sheets></workbook>`),'xl/_rels/workbook.xml.rels':strToU8('<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Target="worksheets/sheet2.xml"/></Relationships>'),'xl/worksheets/sheet1.xml':strToU8(`<worksheet xmlns="${ns}"><dimension ref="A1:AB3008"/><sheetData><row r="8">${csvHeaders.map((v,i)=>`<c r="${col(i+2)}8" t="inlineStr"><is><t>${escape(v)}</t></is></c>`).join('')}</row><row r="9" ht="14">${csvHeaders.map((_,i)=>`<c r="${col(i+2)}9" s="1"/>`).join('')}</row></sheetData><dataValidations count="1"><dataValidation type="list" sqref="R9:R3008"><formula1>"신규,상담 진행,안내 완료"</formula1></dataValidation></dataValidations></worksheet>`),'xl/worksheets/sheet2.xml':strToU8(`<worksheet xmlns="${ns}"><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>preserved instructions</t></is></c></row></sheetData></worksheet>`),'xl/styles.xml':strToU8('<styleSheet/>')}));}
function cell(bytes,address){const files=unzipSync(bytes),xml=new DOMParser().parseFromString(strFromU8(files['xl/worksheets/sheet1.xml']),'application/xml'),c=Array.from(xml.getElementsByTagNameNS(ns,'c')).find(c=>c.getAttribute('r')===address);return c?.getElementsByTagNameNS(ns,'t')[0]?.textContent||'';}
function edit(bytes,address,value){const files=unzipSync(bytes),text=strFromU8(files['xl/worksheets/sheet1.xml']);files['xl/worksheets/sheet1.xml']=strToU8(text.replace(new RegExp(`<c\\b(?=[^>]*r="${address}")[^>]*(?:/>|>[\\s\\S]*?</c>)`),`<c r="${address}" t="inlineStr"><is><t>${escape(value)}</t></is></c>`));return Buffer.from(zipSync(files));}
function record(){return {id:'lead_20261226_a1111111-1111-4111-8111-111111111111',createdAt:'2026-12-26T00:00:00.000Z',consentedAt:'2026-12-26T00:00:00.000Z',fields:normalizeInquiry({service:'비상주오피스',name:'연동 테스트',phone:'01000000000',message:'=HYPERLINK("https://example.com")',consent:true,noticeAccepted:true,details:{industry:'전자상거래',permitRequired:'확인 필요',authorityChecked:'미확인'}}),status:'신규',assignee:'',lastContactDate:'',notes:''};}
function configure(){process.env.ONEDRIVE_CLIENT_ID='11111111-1111-4111-8111-111111111111';process.env.ONEDRIVE_CLIENT_SECRET='synthetic-client-secret';process.env.ONEDRIVE_ACCOUNT_EMAIL='owner@example.com';process.env.ONEDRIVE_TARGET_LINK='https://1drv.ms/f/synthetic-share';}

test('Excel sync accumulates unique receipts, preserves manual edits and other sheets, and removes only owned deleted records',()=>{
  const original=fixture(),r=record(),first=mergeInquiryWorkbook(original,[r]);assert.equal(first.added,1);assert.equal(cell(first.bytes,'B9'),r.id);assert.equal(cell(first.bytes,'F9'),'010-0000-0000');assert.equal(cell(first.bytes,'L9'),r.fields.message);
  const xml=strFromU8(unzipSync(first.bytes)['xl/worksheets/sheet1.xml']);assert.ok(!xml.includes('<f>'));assert.ok(xml.includes('dataValidation'));assert.deepEqual(unzipSync(first.bytes)['xl/worksheets/sheet2.xml'],unzipSync(original)['xl/worksheets/sheet2.xml']);
  const unchanged=mergeInquiryWorkbook(first.bytes,[r],first.rows);assert.equal(unchanged.changed,false);assert.equal(unchanged.added,0);
  const manual=edit(first.bytes,'U9','엑셀에서 기록한 메모'),updated={...r,status:'안내 완료'},second=mergeInquiryWorkbook(manual,[updated],first.rows);assert.equal(cell(second.bytes,'U9'),'엑셀에서 기록한 메모');assert.equal(cell(second.bytes,'R9'),'안내 완료');
  const conflicting=mergeInquiryWorkbook(second.bytes,[{...updated,notes:'홈페이지의 다른 메모'}],second.rows);assert.equal(conflicting.conflicts,1);assert.equal(cell(conflicting.bytes,'U9'),'엑셀에서 기록한 메모');
  const deleted=mergeInquiryWorkbook(second.bytes,[],second.rows);assert.equal(deleted.removed,1);assert.equal(cell(deleted.bytes,'B9'),'');assert.equal(cell(deleted.bytes,'U9'),'');
  const foreign=mergeInquiryWorkbook(first.bytes,[],{});assert.equal(foreign.changed,false);assert.equal(cell(foreign.bytes,'B9'),r.id);
  assert.throws(()=>mergeInquiryWorkbook(edit(original,'B8','다른 문서'),[r]),{status:422});
  const bad=unzipSync(original);bad['xl/worksheets/sheet1.xml']=strToU8('<!DOCTYPE x [<!ENTITY x "bad">]><worksheet/>');assert.throws(()=>mergeInquiryWorkbook(zipSync(bad),[r]),{status:422});
});

test('custom staff, native completion checkboxes and notes survive new receipts without shrinking the extended table',()=>{
  const files=unzipSync(fixture()),extra=['상담스탭','완료체크','상담기록','내부 분류'],columns=['AC','AD','AE','AF'];
  let sheet=strFromU8(files['xl/worksheets/sheet1.xml']).replace('A1:AB3008','A1:AF3008');
  sheet=sheet.replace('</row>',extra.map((v,i)=>`<c r="${columns[i]}8" t="inlineStr"><is><t>${escape(v)}</t></is></c>`).join('')+'</row>');
  sheet=sheet.replace('</sheetData>','<row r="10"><c r="AD10" s="3" cm="1" t="b"><v>0</v></c></row><row r="3008"><c r="AD3008" s="3" cm="1" t="b"><v>0</v></c></row></sheetData>');
  sheet=sheet.replace('<row r="9" ht="14">','<row r="9" ht="14"><c r="AD9" s="3" cm="1" t="b"><v>0</v></c><c r="AF9" s="1"/>');
  files['xl/worksheets/sheet1.xml']=strToU8(sheet);
  // Excel may place a new header beside a table before expanding its metadata.
  files['xl/tables/table1.xml']=strToU8(`<table xmlns="${ns}" ref="B8:AB9"><autoFilter ref="B8:AB9"/><tableColumns count="27">${csvHeaders.map((v,i)=>`<tableColumn id="${i+1}" name="${escape(v)}"/>`).join('')}</tableColumns></table>`);
  const source=zipSync(files),r={...record(),assignee:'첫 담당자',notes:'첫 상담 기록',completed:false},first=mergeInquiryWorkbook(source,[r]);
  assert.equal(first.added,1);assert.equal(cell(first.bytes,'B9'),r.id);assert.equal(cell(first.bytes,'AC9'),'첫 담당자');assert.equal(cell(first.bytes,'AE9'),'첫 상담 기록');
  const parseSheet=bytes=>new DOMParser().parseFromString(strFromU8(unzipSync(bytes)['xl/worksheets/sheet1.xml']),'application/xml');
  const checkbox=(bytes,address)=>Array.from(parseSheet(bytes).getElementsByTagNameNS(ns,'c')).find(c=>c.getAttribute('r')===address);
  assert.equal(checkbox(first.bytes,'AD9').getAttribute('t'),'b');assert.equal(checkbox(first.bytes,'AD9').textContent,'0');
  let manual=edit(edit(edit(first.bytes,'AC9','엑셀 담당자'),'AE9','엑셀에서 남긴 상담 기록'),'AF9','내부 분류 유지');
  const remote=unzipSync(manual);remote['xl/worksheets/sheet1.xml']=strToU8(strFromU8(remote['xl/worksheets/sheet1.xml']).replace(/(<c\b[^>]*r="AD9"[^>]*>)[\s\S]*?<\/c>/,'$1<v>1</v></c>'));manual=zipSync(remote);
  const r2={...r,id:'lead_20261226_b1111111-1111-4111-8111-111111111111'},second=mergeInquiryWorkbook(manual,[r,r2],first.rows);
  assert.equal(second.added,1);assert.equal(cell(second.bytes,'B10'),r2.id);assert.equal(cell(second.bytes,'AC9'),'엑셀 담당자');assert.equal(cell(second.bytes,'AE9'),'엑셀에서 남긴 상담 기록');assert.equal(cell(second.bytes,'AF9'),'내부 분류 유지');assert.equal(checkbox(second.bytes,'AD9').textContent,'1');
  assert.equal(checkbox(second.bytes,'AD10').getAttribute('s'),'3');assert.equal(checkbox(second.bytes,'AD10').getAttribute('cm'),'1');assert.equal(checkbox(second.bytes,'AD10').getAttribute('t'),'b');
  const current=unzipSync(second.bytes),table=new DOMParser().parseFromString(strFromU8(current['xl/tables/table1.xml']),'application/xml');assert.equal(table.documentElement.getAttribute('ref'),'B8:AF10');assert.equal(table.getElementsByTagNameNS(ns,'tableColumn').length,31);assert.equal(table.getElementsByTagNameNS(ns,'tableColumns')[0].getAttribute('count'),'31');assert.equal(parseSheet(second.bytes).getElementsByTagNameNS(ns,'dimension')[0].getAttribute('ref'),'A1:AF3008');
  assert.deepEqual(current['xl/styles.xml'],files['xl/styles.xml']);assert.deepEqual(current['xl/worksheets/sheet2.xml'],files['xl/worksheets/sheet2.xml']);
  const conflict=mergeInquiryWorkbook(second.bytes,[{...r,assignee:'다른 담당자',notes:'다른 기록'},r2],second.rows);assert.equal(conflict.conflicts,2);assert.equal(cell(conflict.bytes,'AC9'),'엑셀 담당자');
  const done=mergeInquiryWorkbook(second.bytes,[r,{...r2,completed:true}],second.rows);assert.equal(checkbox(done.bytes,'AD10').textContent,'1');
  const third=mergeInquiryWorkbook(second.bytes,[r,r2,{...r,id:'lead_20261226_c1111111-1111-4111-8111-111111111111'}],second.rows);assert.equal(checkbox(third.bytes,'AD11').getAttribute('s'),'3');assert.equal(checkbox(third.bytes,'AD11').getAttribute('cm'),'1');assert.equal(checkbox(third.bytes,'AD11').getAttribute('t'),'b');
  const deleted=mergeInquiryWorkbook(second.bytes,[r2],second.rows);assert.equal(cell(deleted.bytes,'B9'),'');assert.equal(cell(deleted.bytes,'AC9'),'');assert.equal(cell(deleted.bytes,'AE9'),'');assert.equal(checkbox(deleted.bytes,'AD9').textContent,'0');assert.equal(cell(deleted.bytes,'AF9'),'내부 분류 유지');
});

test('Graph requests stay on Microsoft, follow stable item IDs and fail closed on conditional-write conflicts',async()=>{
  const calls=[],transport=async(url,options)=>{calls.push({url,options});if(url.endsWith('/content')&&options.method==='PUT')return new Response('',{status:412});if(url.endsWith('/content'))return new Response(null,{status:302,headers:{location:'https://files.example.com/private'}});return Response.json({id:'file-id',name:'이동한 파일.xlsx'});},graph=graphClient('synthetic-token',{transport});
  assert.equal((await graph.metadata({driveId:'drive-id',itemId:'file-id'})).name,'이동한 파일.xlsx');assert.ok(calls[0].url.includes('/drives/drive-id/items/file-id?'));
  await assert.rejects(graph.replace({driveId:'drive-id',itemId:'file-id'},new Uint8Array([1]),'"before"'),{code:'conflict'});assert.equal(calls[1].options.headers['If-Match'],'"before"');
  await assert.rejects(graph.content({driveId:'drive-id',itemId:'file-id'}),{code:'network'});assert.equal(calls.length,3);await assert.rejects(graph.json('https://attacker.example/v1.0/me'),{code:'network'});assert.equal(calls.length,3);
  assert.throws(()=>sharedToken('http://1drv.ms/a'),{status:400});assert.throws(()=>sharedToken('https://attacker.example/a'),{status:400});assert.ok(sharedToken('https://1drv.ms/f/a').startsWith('u!'));
});

test('Microsoft connection requires owner CSRF, a matching one-time cookie/state, the designated account and verified file write access',async()=>{
  const temp=await fs.mkdtemp(path.join(os.tmpdir(),'maenswer-onedrive-auth-'));process.env.CMS_LOCAL_DIR=temp;process.env.CMS_SESSION_SECRET=randomBytes(48).toString('hex');configure();
  const setup=randomBytes(24).toString('hex');process.env.CMS_SETUP_TOKEN_HASH=createHash('sha256').update(setup).digest('hex');const cms=(await import('../api/cms.mjs')).default;
  let auth,writeCalls=0,account='owner@example.com',conditionalChecks=true;const bytes=fixture();
  const clientFactory=()=>({getAuthCodeUrl:async value=>{auth=value;return 'https://login.microsoftonline.com/consumers/oauth2/v2.0/authorize?state='+value.state;},acquireTokenByCode:async value=>{assert.ok(value.codeVerifier);return {accessToken:'synthetic-access-token',idTokenClaims:{nonce:auth.nonce},account:{username:account,homeAccountId:'synthetic-home-id'}};},getTokenCache:()=>({serialize:()=>JSON.stringify({token:'synthetic-access-token'})})});
  const graphFactory=()=>({resolve:async()=>({driveId:'drive-id',itemId:'file-id',name:'상담.xlsx',webUrl:'https://onedrive.live.com/example'}),metadata:async()=>({eTag:'"file-version"'}),content:async()=>bytes,replace:async(_target,body,etag)=>{assert.deepEqual(body,bytes);if(etag.startsWith('"maenswer-check-')){if(conditionalChecks)throw new OneDriveError('conflict',409);return {};}assert.equal(etag,'"file-version"');writeCalls++;}});
  const onedrive=makeOneDriveHandler({clientFactory,graphFactory,enqueue:async()=>{}}),server=http.createServer((req,res)=>req.url.startsWith('/api/cms')?cms(req,res):onedrive(req,res));await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const origin=`http://127.0.0.1:${server.address().port}`;process.env.CMS_ORIGIN=origin;
  let csrf='';const jar=new Map();async function request(route,action,body,{headers={},auth=true,redirect='manual'}={}){const response=await fetch(origin+'/api/'+route+'?action='+action,{method:body===undefined?'GET':'POST',redirect,headers:{...(auth?{cookie:[...jar].map(([k,v])=>k+'='+v).join('; ')}:{}),...(body!==undefined?{Origin:origin,'Content-Type':'application/json','X-CMS-CSRF':csrf}:{}),...headers},body:body===undefined?undefined:JSON.stringify(body)});for(const line of response.headers.getSetCookie()){const [name,value]=line.split(';')[0].split('=');jar.set(name,value);}return {status:response.status,headers:response.headers,body:response.headers.get('content-type')?.includes('application/json')?await response.json():await response.text()};}
  try{
    const denied=result=>{assert.equal(result.status,303);assert.equal(result.headers.get('location'),'/admin/inquiries/?onedrive=denied');};
    assert.equal((await request('onedrive','status',undefined,{auth:false})).status,401);assert.equal((await request('onedrive','connect',{}, {auth:false})).status,401);denied(await request('onedrive','callback&state=bad&code=bad',undefined));
    const signed=await request('cms','setup',{setupToken:setup,password:'OneDrive setup password 2026!'});csrf=signed.body.csrf;assert.equal(signed.status,200);
    assert.equal((await request('onedrive','connect',{}, {headers:{'X-CMS-CSRF':'wrong'}})).status,403);assert.equal((await request('onedrive','connect',{}, {headers:{Origin:'https://wrong.example'}})).status,403);
    assert.equal((await request('onedrive','connect',{})).status,200);assert.equal(auth.loginHint,'owner@example.com');assert.equal(auth.codeChallengeMethod,'S256');assert.ok(auth.scopes.includes('Files.ReadWrite'));assert.ok(auth.scopes.includes('offline_access'));
    denied(await request('onedrive','callback&state='+auth.state+'&code=synthetic-code',undefined,{auth:false}));
    account='other@example.com';denied(await request('onedrive','callback&state='+auth.state+'&code=synthetic-code',undefined));assert.equal(writeCalls,0);
    account='owner@example.com';assert.equal((await request('onedrive','connect',{})).status,200);const state=auth.state,completed=await request('onedrive','callback&state='+state+'&code=synthetic-code',undefined);assert.equal(completed.status,303);assert.equal(completed.headers.get('location'),'/admin/inquiries/?onedrive=connected');assert.equal(writeCalls,1);
    const raw=await fs.readFile(path.join(temp,connectionKey),'utf8');assert.ok(!raw.includes('synthetic-access-token'));const saved=(await readJson(connectionKey)).value;assert.equal(JSON.parse((await unsealPrivate(saved.cache)).cache).token,'synthetic-access-token');assert.equal(saved.target.itemId,'file-id');
    denied(await request('onedrive','callback&state='+state+'&code=synthetic-code',undefined));
    const status=await request('onedrive','status');assert.equal(status.body.connected,true);assert.ok(!JSON.stringify(status.body).includes('cache'));assert.ok(!JSON.stringify(status.body).includes('synthetic-access-token'));
    assert.equal((await request('onedrive','disconnect',{})).status,200);assert.equal((await readJson(connectionKey)).value.cache,null);
    conditionalChecks=false;assert.equal((await request('onedrive','connect',{})).status,200);denied(await request('onedrive','callback&state='+auth.state+'&code=synthetic-code',undefined));assert.equal((await readJson(connectionKey)).value.enabled,false);assert.equal(writeCalls,1);
  }finally{await new Promise(resolve=>server.close(resolve));await fs.rm(temp,{recursive:true,force:true});}
});

test('a receipt arriving during an upload remains queued and is included in the next pass without parallel replacements',async()=>{
  const temp=await fs.mkdtemp(path.join(os.tmpdir(),'maenswer-onedrive-concurrent-'));process.env.CMS_LOCAL_DIR=temp;process.env.CMS_SESSION_SECRET=randomBytes(48).toString('hex');let bytes=fixture(),reads=0,puts=0,release,reading;
  const gate=new Promise(resolve=>{release=resolve;}),entered=new Promise(resolve=>{reading=resolve;}),first=record(),second={...first,id:'lead_20261226_b1111111-1111-4111-8111-111111111111',fields:{...first.fields,name:'두 번째 접수'}};
  await changeConnection(c=>Object.assign(c,{enabled:true,connectionId:'concurrent',requested:1,synced:0,rows:{},cache:'synthetic-cache',target:{driveId:'drive-id',itemId:'file-id'}}));
  const authorize=async()=>({sealedCache:'synthetic-cache',graph:{metadata:async()=>({eTag:'"version"',name:'상담.xlsx',webUrl:'https://onedrive.live.com/example'}),content:async()=>bytes,replace:async(_t,next)=>{bytes=Buffer.from(next);puts++;}}});
  const records=async()=>{if(++reads===1){reading();await gate;return [first];}return [first,second];};let job;
  try{job=runOneDriveSync({authorize,records});await entered;const overlapping=await runOneDriveSync({authorize,records});await changeConnection(c=>{c.requested++;});release();assert.equal(overlapping.state,'pending');assert.equal((await job).state,'connected');assert.equal(cell(bytes,'B9'),first.id);assert.equal(cell(bytes,'B10'),second.id);assert.equal((await readJson(connectionKey)).value.synced,2);assert.equal(puts,2);}finally{release();if(job)await job;await fs.rm(temp,{recursive:true,force:true});}
});

test('failed OneDrive transfers retain pending work, retry safely and preserve the item ID after a move',async()=>{
  const temp=await fs.mkdtemp(path.join(os.tmpdir(),'maenswer-onedrive-sync-'));process.env.CMS_LOCAL_DIR=temp;process.env.CMS_SESSION_SECRET=randomBytes(48).toString('hex');configure();let bytes=fixture(),fail=true,puts=0;
  await changeConnection(c=>Object.assign(c,{enabled:true,connectionId:'test-connection',requested:1,synced:0,rows:{},cache:'synthetic-encrypted-cache',target:{driveId:'drive-id',itemId:'file-id',name:'original.xlsx',webUrl:'https://onedrive.live.com/original'}}));
  const authorize=async()=>({sealedCache:await sealPrivate({cache:'rotated'}),graph:{metadata:async target=>{assert.equal(target.itemId,'file-id');return {eTag:'"version"',name:'이동한 상담.xlsx',webUrl:'https://onedrive.live.com/moved'};},content:async()=>bytes,replace:async(_target,next,etag)=>{assert.equal(etag,'"version"');if(fail)throw new OneDriveError('conflict',409);bytes=Buffer.from(next);puts++;}}});
  try{assert.equal((await runOneDriveSync({authorize,records:async()=>[record()]})).state,'retry_required');assert.equal((await readJson(connectionKey)).value.synced,0);assert.equal(puts,0);
    fail=false;const success=await runOneDriveSync({authorize,records:async()=>[record()]});assert.equal(success.state,'connected');assert.equal(puts,1);assert.equal(cell(bytes,'B9'),record().id);
    const saved=(await readJson(connectionKey)).value;assert.equal(saved.target.itemId,'file-id');assert.equal(saved.target.name,'이동한 상담.xlsx');assert.equal(saved.synced,1);assert.equal((await oneDriveStatus()).state,'connected');
    assert.equal((await runOneDriveSync({authorize,records:async()=>[record()]})).state,'connected');assert.equal(puts,1);
    await changeConnection(c=>{c.requested++;});await runOneDriveSync({authorize,records:async()=>[]});assert.equal(cell(bytes,'B9'),'');assert.equal(puts,2);
  }finally{await fs.rm(temp,{recursive:true,force:true});}
});

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import {randomBytes,createHash} from 'node:crypto';
import {unzipSync,zipSync,strFromU8,strToU8} from 'fflate';
import {DOMParser} from '@xmldom/xmldom';
import cms from '../api/cms.mjs';
import inquiries from '../api/inquiries.mjs';
import {createInquiry,normalizeInquiry} from '../lib/inquiry-model.mjs';
import {exportInquiryWorkbook,readWorkbookBody,inquiryWorkbookName,inquiryWorkbookType,maxManualWorkbookBytes} from '../lib/inquiry-export.mjs';
import {saveInquiryWorkbook,workbookName} from '../public/assets/inquiry-export.js';
const ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const readCell=(bytes,address)=>{const files=unzipSync(bytes),parser=new DOMParser(),sheet=parser.parseFromString(strFromU8(files['xl/worksheets/sheet1.xml']),'application/xml'),c=Array.from(sheet.getElementsByTagNameNS(ns,'c')).find(x=>x.getAttribute('r')===address);if(!c)return '';if(c.getAttribute('t')==='s'){const shared=parser.parseFromString(strFromU8(files['xl/sharedStrings.xml']),'application/xml');return shared.getElementsByTagNameNS(ns,'si')[Number(c.textContent)].textContent;}return c.textContent;};
function edit(bytes,address,value){const files=unzipSync(bytes);files['xl/worksheets/sheet1.xml']=strToU8(strFromU8(files['xl/worksheets/sheet1.xml']).replace(new RegExp(`<(?:[\\w]+:)?c\\b(?=[^>]*r="${address}")[^>]*(?:/>|>[\\s\\S]*?</(?:[\\w]+:)?c>)`),`<c xmlns="${ns}" r="${address}" t="inlineStr"><is><t>${value}</t></is></c>`));return zipSync(files);}

test('owner-only XLSX exports use the exact OneDrive name and merge a user workbook without replacing handwritten records',async()=>{
  const temp=await fs.mkdtemp(path.join(os.tmpdir(),'maenswer-xlsx-export-'));process.env.CMS_LOCAL_DIR=temp;process.env.CMS_SESSION_SECRET=randomBytes(48).toString('hex');const setup=randomBytes(24).toString('hex');process.env.CMS_SETUP_TOKEN_HASH=createHash('sha256').update(setup).digest('hex');
  const server=http.createServer((req,res)=>req.url.startsWith('/api/cms')?cms(req,res):inquiries(req,res));await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const origin=`http://127.0.0.1:${server.address().port}`;process.env.CMS_ORIGIN=origin;
  let cookie,csrf;
  const request=(action,options={})=>fetch(origin+'/api/inquiries?action='+action,{...options,headers:{...(cookie?{cookie}:{}),...options.headers}});
  try{
    assert.equal((await request('export-xlsx')).status,401);
    assert.equal((await request('export-xlsx',{method:'POST',headers:{'Content-Type':'application/octet-stream'},body:'not an Excel'})).status,401);
    const login=await fetch(origin+'/api/cms?action=setup',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({setupToken:setup,password:'Excel export testing password 2026!'})});assert.equal(login.status,200);cookie=login.headers.getSetCookie().map(c=>c.split(';')[0]).join('; ');csrf=(await login.json()).csrf;
    const fields=normalizeInquiry({service:'AI마케팅 교육',name:'내보내기 검사',phone:'01000000000',message:'=HYPERLINK("https://example.com")',consent:true});
    const id='lead_20261226_a1111111-1111-4111-8111-111111111111';await createInquiry(id,fields);
    const first=await request('export-xlsx&service=없는분야&search=일치없음');assert.equal(first.status,200);assert.equal(first.headers.get('content-type'),inquiryWorkbookType);assert.equal(first.headers.get('cache-control'),'private, no-store');assert.equal(decodeURIComponent(first.headers.get('content-disposition').split("filename*=UTF-8''")[1]),inquiryWorkbookName);assert.equal(workbookName,inquiryWorkbookName);
    const bytes=new Uint8Array(await first.arrayBuffer());assert.equal(readCell(bytes,'B9'),id);assert.equal(readCell(bytes,'AC8'),'상담스탭');assert.equal(readCell(bytes,'AD8'),'완료체크');assert.equal(readCell(bytes,'AE8'),'상담기록');assert.equal(readCell(bytes,'L9'),fields.message);assert.ok(!strFromU8(unzipSync(bytes)['xl/worksheets/sheet1.xml']).includes('<f>'));
    const original=edit(edit(edit(bytes,'AC9','엑셀 담당자'),'AE9','엑셀에서 적은 상담 메모'),'AD9','완료');
    const id2='lead_20261226_b1111111-1111-4111-8111-111111111111';await createInquiry(id2,{...fields,name:'새 접수'});
    const postHeaders={Origin:origin,'Content-Type':'application/octet-stream','X-CMS-CSRF':csrf};
    assert.equal((await request('export-xlsx',{method:'POST',headers:{...postHeaders,'X-CMS-CSRF':'wrong'},body:original})).status,403);
    assert.equal((await request('export-xlsx',{method:'POST',headers:{...postHeaders,Origin:'https://wrong.example'},body:original})).status,403);
    assert.equal((await request('export-xlsx',{method:'POST',headers:{...postHeaders,'Content-Type':'text/plain'},body:'not an Excel'})).status,415);
    assert.equal((await request('export-xlsx',{method:'POST',headers:postHeaders,body:'PKnot-an-Excel'})).status,422);
    const second=await request('export-xlsx',{method:'POST',headers:postHeaders,body:original});assert.equal(second.status,200);assert.equal(second.headers.get('x-inquiry-added'),'1');const merged=new Uint8Array(await second.arrayBuffer());
    assert.equal(readCell(merged,'B9'),id);assert.equal(readCell(merged,'B10'),id2);assert.equal(readCell(merged,'AC9'),'엑셀 담당자');assert.equal(readCell(merged,'AE9'),'엑셀에서 적은 상담 메모');assert.equal(readCell(merged,'AD9'),'완료');assert.deepEqual(unzipSync(merged)['xl/worksheets/sheet2.xml'],unzipSync(original)['xl/worksheets/sheet2.xml']);
    const again=await request('export-xlsx',{method:'POST',headers:postHeaders,body:merged});assert.equal(again.headers.get('x-inquiry-added'),'0');assert.deepEqual(new Uint8Array(await again.arrayBuffer()),merged);
    await assert.rejects(readWorkbookBody({headers:{'content-type':'application/octet-stream','content-length':maxManualWorkbookBytes+1}}),{status:413});
    assert.throws(()=>exportInquiryWorkbook([],new Uint8Array()),{status:422});
  }finally{await new Promise(resolve=>server.close(resolve));await fs.rm(temp,{recursive:true,force:true});}
});

test('saving to an existing file waits for a valid export, detects concurrent edits, and aborts failed writes',async()=>{
  const file=new File(['existing spreadsheet bytes'],workbookName,{lastModified:1000}),events=[];let committed='existing spreadsheet bytes',staged;
  const handle={name:workbookName,getFile:async()=>file,createWritable:async()=>{events.push('writable');return {write:async blob=>{staged=await blob.text();events.push('write');},close:async()=>{committed=staged;events.push('close');},abort:async()=>{events.push('abort');}};}};
  const picker=async options=>{assert.equal(options.suggestedName,workbookName);events.push('picker');return handle;};
  const request=async(url,options)=>{events.push('request');assert.ok(url.includes('export-xlsx'));assert.equal(options.method,'POST');assert.equal(options.body,file);assert.equal(options.headers['X-CMS-CSRF'],'synthetic-csrf');assert.equal(options.headers['Content-Type'],'application/octet-stream');return new Response('updated spreadsheet bytes',{headers:{'Content-Type':inquiryWorkbookType,'X-Inquiry-Added':'2'}});};
  const saved=await saveInquiryWorkbook({csrf:'synthetic-csrf',picker,request});assert.equal(saved.saved,true);assert.equal(saved.added,2);assert.equal(committed,'updated spreadsheet bytes');assert.deepEqual(events,['picker','request','writable','write','close']);
  let writes=0;const badHandle={...handle,createWritable:async()=>{writes++;throw Error('must not write');}};
  await assert.rejects(saveInquiryWorkbook({csrf:'csrf',picker:async()=>badHandle,request:async()=>Response.json({error:'server unavailable'},{status:503})}),/server unavailable/);assert.equal(writes,0);
  let reads=0;const changedHandle={...badHandle,getFile:async()=>++reads===1?file:new File(['other editor changed this'],workbookName,{lastModified:2000})};
  await assert.rejects(saveInquiryWorkbook({csrf:'synthetic-csrf',picker:async()=>changedHandle,request}),/파일이 바뀌었습니다/);assert.equal(writes,0);
  let aborted=false;const broken={...handle,createWritable:async()=>({write:async()=>{throw Error('disk write failed');},close:async()=>{assert.fail('must not close a failed write');},abort:async()=>{aborted=true;}})};
  await assert.rejects(saveInquiryWorkbook({csrf:'synthetic-csrf',picker:async()=>broken,request}),/disk write failed/);assert.equal(aborted,true);
  const cancelled=await saveInquiryWorkbook({csrf:'csrf',picker:async()=>{throw Object.assign(Error(),{name:'AbortError'});},request:async()=>{assert.fail('no request after picker cancellation');}});assert.equal(cancelled.cancelled,true);
  let downloaded;await saveInquiryWorkbook({csrf:'csrf',request:async(_url,options)=>{assert.equal(options.method,'GET');return new Response('new workbook',{headers:{'Content-Type':inquiryWorkbookType}});},download:(_blob,name)=>{downloaded=name;}});assert.equal(downloaded,workbookName);
});

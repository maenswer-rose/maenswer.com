import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash,createHmac,randomUUID,timingSafeEqual} from 'node:crypto';
import {setTimeout as pause} from 'node:timers/promises';
import {list} from '@vercel/blob';
import {CmsError,readJson,writeJson} from './cms-store.mjs';
import {services,contactTimes,contactWays,statuses,authorityStates,detailFields,serviceGroup,fieldVisible,consentVersion} from '../public/assets/inquiry-schema.js';

const prefix='cms/inquiries/months/';
const idPattern=/^lead_(\d{4})(\d{2})(\d{2})_([a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12})$/;
const uuidPattern=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const localDir=()=>process.env.CMS_LOCAL_DIR&&!process.env.VERCEL&&process.env.NODE_ENV!=='production'?process.env.CMS_LOCAL_DIR:null;
export const seoulDate=date=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(date);
export const inquiryCompleted=record=>typeof record.completed==='boolean'?record.completed:['안내 완료','계약 완료'].includes(record.status);
const hash=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
function signingKey(){const key=process.env.CMS_SESSION_SECRET;if(!key||key.length<32)throw new CmsError('상담 연결을 준비하고 있습니다. 전화나 메시지로 문의해 주세요.',503);return key;}
const sign=(nonce,issuedAt)=>createHmac('sha256',signingKey()).update(`maenswer-inquiry-v1|${nonce}|${issuedAt}`).digest('hex');
export function createChallenge(now=Date.now()){
  const nonce=randomUUID();return {nonce,issuedAt:now,signature:sign(nonce,now)};
}
export function verifyChallenge(challenge,now=Date.now()){
  if(!challenge||!uuidPattern.test(challenge.nonce||'')||!Number.isSafeInteger(challenge.issuedAt)||!/^[a-f0-9]{64}$/.test(challenge.signature||'')||challenge.issuedAt>now+30000||now-challenge.issuedAt>7200000)throw new CmsError('신청 화면을 새로고침한 뒤 다시 제출해 주세요.',400);
  if(!timingSafeEqual(Buffer.from(challenge.signature,'hex'),Buffer.from(sign(challenge.nonce,challenge.issuedAt),'hex')))throw new CmsError('신청 화면을 새로고침한 뒤 다시 제출해 주세요.',400);
  const day=seoulDate(new Date(challenge.issuedAt)).replaceAll('-','');
  return `lead_${day}_${challenge.nonce}`;
}
export function recordKey(id){const m=String(id).match(idPattern);if(!m)throw new CmsError('접수번호를 확인해 주세요.',400);return `${prefix}${m[1]}-${m[2]}-${m[4][0]}.json`;}
function text(value,label,max=300,required=false){
  if(value===undefined||value===null)value='';
  if(typeof value!=='string')throw new CmsError(`${label} 입력을 확인해 주세요.`);
  const result=value.trim().replace(/\r\n?/g,'\n');
  if(result.length>max||(required&&!result)||/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(result))throw new CmsError(`${label} 입력을 확인해 주세요.`);
  return result;
}
function choice(value,label,options,required=false){const result=text(value,label,120,required);if(result&&!options.includes(result))throw new CmsError(`${label} 선택을 확인해 주세요.`);return result;}
function dateValue(value,label){const result=text(value,label,10);if(result&&(!/^\d{4}-\d{2}-\d{2}$/.test(result)||Number.isNaN(Date.parse(result+'T00:00:00Z'))||new Date(result+'T00:00:00Z').toISOString().slice(0,10)!==result))throw new CmsError(`${label} 날짜를 확인해 주세요.`);return result;}
export function normalizeInquiry(input){
  if(!input||typeof input!=='object'||Array.isArray(input))throw new CmsError('신청 내용을 확인해 주세요.');
  const service=choice(input.service,'문의 분야',services,true);
  const name=text(input.name,'이름',100,true),phone=text(input.phone,'연락처',40,true);
  if(!/^[+()\d\s-]+$/.test(phone)||phone.replace(/\D/g,'').length<9||phone.replace(/\D/g,'').length>15)throw new CmsError('연락받으실 전화번호를 확인해 주세요.');
  const email=text(input.email,'이메일',254);if(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw new CmsError('이메일 주소를 확인해 주세요.');
  const contactTime=choice(input.contactTime,'연락 희망 시간',contactTimes),contactTimeDetail=contactTime==='직접 입력'?text(input.contactTimeDetail,'연락 희망 시간 상세',200,true):'';
  if(input.consent!==true)throw new CmsError('상담을 위한 개인정보 수집·이용에 동의해 주세요.');
  const group=serviceGroup(service),raw=input.details&&typeof input.details==='object'&&!Array.isArray(input.details)?input.details:{},details={};
  for(const field of detailFields[group]){
    if(!fieldVisible(field,details))continue;
    let value=field.options?choice(raw[field.key],field.label,field.options,field.required):field.type==='date'?dateValue(raw[field.key],field.label):text(raw[field.key]===undefined?'':String(raw[field.key]),field.label,field.max||300,field.required);
    if(field.type==='number'&&value){const n=Number(value);if(!Number.isInteger(n)||n<1||n>9999)throw new CmsError(`${field.label}을 확인해 주세요.`);value=n;}
    if(field.type==='time'&&value&&!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value))throw new CmsError(`${field.label}을 확인해 주세요.`);
    if(field.type==='url'&&value){try{if(!['http:','https:'].includes(new URL(value).protocol))throw Error();}catch{throw new CmsError(`${field.label}은 https://로 시작하는 주소를 입력해 주세요.`);}}
    details[field.key]=value;
  }
  if(details.authorityDate&&details.authorityDate>seoulDate(new Date()))throw new CmsError('관할기관 확인일자는 오늘 이전의 날짜를 입력해 주세요.');
  if(group==='virtual'&&input.noticeAccepted!==true)throw new CmsError('비상주오피스 고객 안내사항을 확인해 주세요.');
  return {service,name,phone,company:text(input.company,'업체명',160),email,contactTime,contactTimeDetail,preferredChannel:choice(input.preferredChannel,'희망 상담 방식',contactWays),message:text(input.message,'문의 내용',4000,true),details,consent:true,noticeAccepted:group==='virtual',source:text(input.source,'접수 경로',300)};
}
function oneYearAfter(value){const date=new Date(value),year=date.getUTCFullYear()+1,month=date.getUTCMonth(),day=Math.min(date.getUTCDate(),new Date(Date.UTC(year,month+1,0)).getUTCDate());return new Date(Date.UTC(year,month,day,date.getUTCHours(),date.getUTCMinutes(),date.getUTCSeconds(),date.getUTCMilliseconds())).toISOString();}
async function mutate(key,operation){
  for(let attempt=0;attempt<8;attempt++){
    const current=await readJson(key),state=current.value||{schemaVersion:1,records:{}};
    if(state.schemaVersion!==1||!state.records||Array.isArray(state.records))throw new CmsError('상담 저장소를 확인해 주세요.',503);
    const result=operation(state);
    if(result.changed===false)return result.value;
    if(Buffer.byteLength(JSON.stringify(state))>2_900_000)throw new CmsError('현재 상담 접수가 많습니다. 전화나 메시지로 문의해 주세요.',503);
    try{await writeJson(key,state,current.version);return result.value;}catch(error){if(error.status!==409)throw error;await pause(Math.min(200,10*2**attempt)+Math.floor(Math.random()*15));}
  }
  throw new CmsError('다른 접수를 저장하고 있습니다. 잠시 후 다시 시도해 주세요.',409);
}
export async function createInquiry(id,fields,now=new Date()){
  const key=recordKey(id),submissionHash=hash(fields);
  return mutate(key,state=>{
    const previous=state.records[id];
    if(previous){if(previous.submissionHash!==submissionHash)throw new CmsError('이 신청은 이미 접수되었습니다. 새 신청은 화면을 새로고침해 주세요.',409);return {changed:false,value:{record:previous,created:false}};}
    const time=now.toISOString(),record={id,createdAt:time,updatedAt:time,expiresAt:oneYearAfter(time),revision:1,consentVersion,consentedAt:time,submissionHash,fields,status:'신규',assignee:'',lastContactDate:'',notes:'',completed:false,completedAt:null,notification:{sms:'not_configured'}};
    state.records[id]=record;return {value:{record,created:true}};
  });
}
export async function getInquiry(id,now=new Date()){
  const current=await readJson(recordKey(id)),record=current.value?.records?.[id];
  if(!record||Date.parse(record.expiresAt)<=now.getTime())throw new CmsError('접수 내역을 찾지 못했습니다.',404);
  return record;
}
async function monthKeys(){
  const local=localDir();
  if(local){try{return (await fs.readdir(path.join(local,prefix))).filter(name=>/^\d{4}-\d{2}-[a-f0-9]\.json$/.test(name)).map(name=>prefix+name);}catch(error){if(error.code==='ENOENT')return [];throw error;}}
  const keys=[];let cursor;
  do{const page=await list({prefix,limit:1000,...(cursor?{cursor}:{})});keys.push(...page.blobs.map(b=>b.pathname).filter(name=>/^cms\/inquiries\/months\/\d{4}-\d{2}-[a-f0-9]\.json$/.test(name)));cursor=page.hasMore?page.cursor:undefined;}while(cursor);
  return keys;
}
async function mapLimited(items,operation){const result=new Array(items.length);let next=0;await Promise.all(Array.from({length:Math.min(6,items.length)},async()=>{while(next<items.length){const index=next++;result[index]=await operation(items[index]);}}));return result;}
export async function allInquiries(now=new Date()){
  const states=await mapLimited(await monthKeys(),key=>readJson(key));
  return states.flatMap(s=>Object.values(s.value?.records||{})).filter(r=>Date.parse(r.expiresAt)>now.getTime()).sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
}
export function filterInquiries(records,{service='',status='',search=''}={}){
  const term=String(search||'').slice(0,200).toLocaleLowerCase('ko-KR');
  return records.filter(r=>(!service||r.fields.service===service)&&(!status||r.status===status)&&(!term||[r.id,r.fields.name,r.fields.phone,r.fields.company,r.fields.message,r.fields.details.industry,r.assignee].join(' ').toLocaleLowerCase('ko-KR').includes(term)));
}
export async function updateInquiry(id,revision,changes,now=new Date()){
  if(!Number.isInteger(revision)||!changes||typeof changes!=='object')throw new CmsError('최신 접수 내용을 다시 불러와 주세요.',400);
  return mutate(recordKey(id),state=>{
    const record=state.records[id];if(!record||Date.parse(record.expiresAt)<=now.getTime())throw new CmsError('접수 내역을 찾지 못했습니다.',404);
    if(record.revision!==revision)throw new CmsError('다른 곳에서 수정되었습니다. 최신 내역을 다시 불러와 주세요.',409);
    const previousCompleted=inquiryCompleted(record);if(changes.completed!==undefined&&typeof changes.completed!=='boolean')throw new CmsError('상담 완료 체크를 확인해 주세요.');
    record.completed=changes.completed===undefined?previousCompleted:changes.completed;record.completedAt=record.completed?(record.completedAt||now.toISOString()):null;
    record.status=choice(changes.status,'처리상태',statuses,true);record.assignee=text(changes.assignee,'담당자',100);record.lastContactDate=dateValue(changes.lastContactDate,'최근 연락일');record.notes=text(changes.notes,'상담메모',4000);
    if(serviceGroup(record.fields.service)==='virtual'){
      record.fields.details.authorityChecked=choice(changes.authorityChecked,'관할기관 확인 여부',authorityStates);
      record.fields.details.authorityName=text(changes.authorityName,'관할기관명',160);record.fields.details.authorityDate=dateValue(changes.authorityDate,'확인일자');record.fields.details.authorityResult=text(changes.authorityResult,'확인 결과 메모',1500);
    }
    record.revision++;record.updatedAt=now.toISOString();return {value:record};
  });
}
export async function deleteInquiry(id,revision){return mutate(recordKey(id),state=>{const record=state.records[id];if(!record)throw new CmsError('접수 내역을 찾지 못했습니다.',404);if(record.revision!==revision)throw new CmsError('최신 내역을 불러온 뒤 삭제해 주세요.',409);delete state.records[id];return {value:{deleted:true}};});}
export async function setSmsResult(id,status){return mutate(recordKey(id),state=>{const record=state.records[id];if(!record)return {changed:false,value:null};record.notification={...record.notification,sms:status,attemptedAt:new Date().toISOString()};return {value:null};});}
export async function purgeExpired(now=new Date()){
  const keys=await monthKeys();
  const counts=await mapLimited(keys,key=>mutate(key,state=>{const ids=Object.keys(state.records).filter(id=>Date.parse(state.records[id].expiresAt)<=now.getTime());if(!ids.length)return {changed:false,value:0};for(const id of ids)delete state.records[id];return {value:ids.length};}));return counts.reduce((total,count)=>total+count,0);
}
const csvCell=value=>'"'+(/^[\s]*[=+@\-\t\r]/.test(String(value??''))?"'":'')+String(value??'').replaceAll('"','""')+'"';
const koreaTime=value=>value?new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false}).format(new Date(value)):'';
export const csvHeaders=['접수번호','접수일시','문의분야','이름','연락처','업체명','이메일','연락희망시간','연락희망시간상세','희망상담방식','문의내용','희망이용일','이용인원','추가답변','개인정보동의','동의일시','처리상태','담당자','최근연락일','상담메모','인허가업종여부','업종명','관할기관확인여부','고객안내확인','관할기관명','확인일자','확인결과메모'];
export function inquiryRowValues(r){const f=r.fields,d=f.details;const extra=(detailFields[serviceGroup(f.service)]||[]).filter(x=>d[x.key]!==''&&d[x.key]!==undefined).map(x=>`${x.label}: ${d[x.key]}`).join('\n');const phone=f.phone.replace(/^([0-9]{3})([0-9]{4})([0-9]{4})$/,'$1-$2-$3');return [r.id,koreaTime(r.createdAt),f.service,f.name,phone,f.company,f.email,f.contactTime,f.contactTimeDetail,f.preferredChannel,f.message,d.startDate||'',d.people||'',extra,'동의',koreaTime(r.consentedAt),r.status,r.assignee,r.lastContactDate,r.notes,d.permitRequired||'',d.industry||'',d.authorityChecked||'',f.noticeAccepted?'확인함':'',d.authorityName||'',d.authorityDate||'',d.authorityResult||''];}
export function inquiriesCsv(records){
  const rows=records.map(inquiryRowValues);
  return '\ufeff'+[csvHeaders,...rows].map(row=>row.map(csvCell).join(',')).join('\r\n')+'\r\n';
}

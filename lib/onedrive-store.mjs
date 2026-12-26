import {sealData,unsealData} from 'iron-session';
import {setTimeout as pause} from 'node:timers/promises';
import {CmsError,readJson,writeJson} from './cms-store.mjs';
export const connectionKey='cms/integrations/onedrive.json';
const lockKey='cms/integrations/onedrive-lock.json';
const password=()=>{if(!process.env.CMS_SESSION_SECRET||process.env.CMS_SESSION_SECRET.length<32)throw new CmsError('관리자 연결 설정이 필요합니다.',503);return process.env.CMS_SESSION_SECRET;};
export const sealPrivate=value=>sealData(value,{password:password(),ttl:0});
export const unsealPrivate=value=>unsealData(value,{password:password(),ttl:0});
export async function changeConnection(operation){for(let attempt=0;attempt<8;attempt++){const current=await readJson(connectionKey),value=current.value||{schemaVersion:1,requested:0,synced:0,rows:{}};const result=await operation(value);if(result===false)return value;try{await writeJson(connectionKey,value,current.version);return value;}catch(e){if(e.status!==409)throw e;await pause(Math.min(200,10*2**attempt)+Math.floor(Math.random()*15));}}throw new CmsError('원드라이브 연결 정보를 다시 불러와 주세요.',409);}
export async function acquireSyncLock(id,now=Date.now()){const current=await readJson(lockKey);if(current.value?.until>now)return false;try{await writeJson(lockKey,{id,until:now+75000},current.version);return true;}catch(e){if(e.status===409)return false;throw e;}}
export async function releaseSyncLock(id){const current=await readJson(lockKey);if(current.value?.id===id)try{await writeJson(lockKey,{id:null,until:0},current.version);}catch(e){if(e.status!==409)throw e;}}

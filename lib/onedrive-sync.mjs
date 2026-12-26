import {randomUUID} from 'node:crypto';
import {waitUntil} from '@vercel/functions';
import {readJson,CmsError} from './cms-store.mjs';
import {allInquiries} from './inquiry-model.mjs';
import {oneDriveConfigured,authorizedGraph} from './onedrive-auth.mjs';
import {connectionKey,changeConnection,acquireSyncLock,releaseSyncLock} from './onedrive-store.mjs';
import {mergeInquiryWorkbook} from './inquiry-xlsx.mjs';
export async function oneDriveStatus(){if(!oneDriveConfigured())return {configured:false,connected:false,state:'setup_required',account:process.env.ONEDRIVE_ACCOUNT_EMAIL||''};const {value:c}=await readJson(connectionKey);return {configured:true,connected:Boolean(c?.enabled&&c.cache&&c.target),state:!c?.enabled?'approval_required':c.lastError?'retry_required':c.requested>c.synced?'pending':'connected',account:c?.account?.username||process.env.ONEDRIVE_ACCOUNT_EMAIL,fileName:c?.target?.name||'',fileUrl:c?.target?.webUrl||'',lastSyncedAt:c?.lastSyncedAt||null,lastError:c?.lastError||null,conflicts:c?.conflicts||0};}
export async function runOneDriveSync({authorize=authorizedGraph,records=allInquiries}={}){
  const lock=randomUUID();if(!await acquireSyncLock(lock))return {state:'pending'};
  try{for(let pass=0;pass<2;pass++){const {value:connection}=await readJson(connectionKey);if(!connection?.enabled||!connection.cache||!connection.target)return {state:'not_connected'};const id=connection.connectionId,requested=connection.requested;
    try{const {graph,sealedCache}=await authorize(connection),metadata=await graph.metadata(connection.target),bytes=await graph.content(connection.target),merged=mergeInquiryWorkbook(bytes,await records(),connection.rows||{});
      if(Buffer.byteLength(JSON.stringify(merged.rows))>2_500_000)throw new CmsError('자동 저장 건수가 많아 파일 분리가 필요합니다. 홈페이지 접수는 보관되어 있습니다.',413);
      const latest=(await readJson(connectionKey)).value;if(latest?.connectionId!==id||!latest.enabled)return {state:'not_connected'};
      if(merged.changed)await graph.replace(connection.target,merged.bytes,metadata.eTag);
      const next=await changeConnection(value=>{if(value.connectionId!==id||!value.enabled)return false;Object.assign(value,{cache:sealedCache,rows:merged.rows,synced:requested,lastSyncedAt:new Date().toISOString(),lastError:null,conflicts:merged.conflicts,target:{...value.target,name:metadata.name,webUrl:metadata.webUrl}});});
      if(next.connectionId!==id||!next.enabled)return {state:'not_connected'};if(next.requested<=next.synced)return {state:'connected',added:merged.added,removed:merged.removed,conflicts:merged.conflicts};
    }catch(error){await changeConnection(value=>{if(value.connectionId!==id)return false;value.lastError={code:error.code||'sync_failed',message:error.status?error.message:'원드라이브 전송을 완료하지 못했습니다. 다시 전송할 수 있습니다.',at:new Date().toISOString()};});return {state:'retry_required'};}
  }return {state:'pending'};}finally{await releaseSyncLock(lock);}
}
export async function requestOneDriveSync(){if(!oneDriveConfigured())return {state:'setup_required'};const next=await changeConnection(value=>{if(!value.enabled||!value.cache)return false;value.requested=(value.requested||0)+1;});if(!next.enabled||!next.cache)return {state:'not_connected'};const job=runOneDriveSync().catch(()=>{console.error('OneDrive transfer remains pending');return {state:'retry_required'};});if(process.env.VERCEL){waitUntil(job);return {state:'pending'};}return job;}
export async function queueOneDriveSync(){try{return await requestOneDriveSync();}catch{console.error('OneDrive transfer could not be scheduled');return {state:'retry_required'};}}

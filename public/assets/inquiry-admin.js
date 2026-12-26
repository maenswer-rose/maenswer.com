import {services,statuses,detailFields,serviceGroup} from './inquiry-schema.js';
import {startOneDrive} from './onedrive-admin.js';
import {saveInquiryWorkbook} from './inquiry-export.js';
const $=id=>document.getElementById(id),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const stamp=v=>v?new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',dateStyle:'medium',timeStyle:'short'}).format(new Date(v)):'';
let csrf='',current=null,page=1,listState=null,dirty=false,busy=false,timer;
function notice(message,type=''){$('lead-notice').textContent=message;$('lead-notice').className='notice '+type;}
function showLogin(setup=false){$('lead-workspace').hidden=true;$('lead-connection').hidden=true;$('lead-login').hidden=false;$('lead-logout').hidden=true;$('lead-login-submit').disabled=setup;$('lead-login-help').textContent=setup?'먼저 기존 관리자 화면에서 첫 비밀번호를 설정해 주세요.':'기존 글 관리와 같은 관리자 비밀번호를 사용합니다.';}
async function api(action,body){
  const response=await fetch('/api/inquiries?action='+action,{method:body?'POST':'GET',credentials:'same-origin',cache:'no-store',headers:body?{'Content-Type':'application/json','X-CMS-CSRF':csrf}:undefined,body:body?JSON.stringify(body):undefined});
  const data=await response.json();if(!response.ok){if(response.status===401)showLogin();const error=new Error(data.error||'요청을 완료하지 못했습니다.');error.status=response.status;throw error;}return data;
}
async function cms(action,body){const response=await fetch('/api/cms?action='+action,{method:body?'POST':'GET',credentials:'same-origin',cache:'no-store',headers:body?{'Content-Type':'application/json','X-CMS-CSRF':csrf}:undefined,body:body?JSON.stringify(body):undefined}),data=await response.json();if(!response.ok)throw Error(data.error||'관리자 연결을 확인해 주세요.');return data;}
function filters(){return new URLSearchParams({service:$('lead-service-filter').value,status:$('lead-status-filter').value,search:$('lead-search').value,page:String(page)});}
function leave(){return !busy&&(!dirty||confirm('저장하지 않은 상담 기록이 있습니다. 계속하시겠어요?'));}
async function load(){
  listState=await api('list&'+filters());$('lead-total').textContent=`${listState.total}건`;$('lead-counts').textContent=`신규 ${listState.counts['신규']}건 / 상담 진행 ${listState.counts['상담 진행']}건`;
  $('lead-page').textContent=`${listState.page} / ${listState.pages}`;$('lead-prev').disabled=page<=1;$('lead-next').disabled=page>=listState.pages;
  $('lead-items').innerHTML=listState.items.map(item=>`<button type="button" class="post-item${current?.id===item.id?' is-current':''}" data-lead="${esc(item.id)}"><span class="lead-item-heading"><strong>${esc(item.name)}</strong><em>${esc(item.status)}</em></span><small>${esc(item.service)}${item.company?' / '+esc(item.company):''}</small><small>${esc(item.phone)} / ${esc(stamp(item.createdAt))}</small><p class="lead-preview">${esc(item.message)}</p></button>`).join('')||'<p class="muted">접수된 상담이 없습니다.</p>';
}
function renderDetail(){
  const r=current,f=r.fields,d=f.details,rows=[['문의 분야',f.service],['이름 또는 담당자명',f.name],['연락처',f.phone],['업체명',f.company],['이메일',f.email],['연락 희망 시간',[f.contactTime,f.contactTimeDetail].filter(Boolean).join(' / ')],['희망 상담 방식',f.preferredChannel],['문의 내용',f.message]];
  for(const field of detailFields[serviceGroup(f.service)]||[])if(!field.key.startsWith('authority')&&d[field.key]!==''&&d[field.key]!==undefined)rows.push([field.label,d[field.key]]);
  $('lead-details').innerHTML=rows.filter(([,v])=>v!==''&&v!==undefined).map(([label,value])=>`<dt>${esc(label)}</dt><dd>${esc(value)}</dd>`).join('');
  $('lead-empty').hidden=true;$('lead-editor').hidden=false;$('lead-heading').textContent=f.name+'님 상담';$('lead-created').textContent=stamp(r.createdAt)+' 접수';$('lead-id').textContent=r.id;
  $('lead-status').value=r.status;$('lead-assignee').value=r.assignee;$('lead-last-contact').value=r.lastContactDate;$('lead-notes').value=r.notes;$('lead-completed').checked=typeof r.completed==='boolean'?r.completed:['안내 완료','계약 완료'].includes(r.status);$('lead-completed-time').textContent=r.completedAt?'완료 기록: '+stamp(r.completedAt):'상담을 마친 뒤 완료 여부를 체크해 주세요.';
  $('lead-authority').hidden=serviceGroup(f.service)!=='virtual';$('lead-authority-state').value=d.authorityChecked||'';$('lead-authority-name').value=d.authorityName||'';$('lead-authority-date').value=d.authorityDate||'';$('lead-authority-result').value=d.authorityResult||'';
  $('lead-consent-meta').textContent='개인정보 동의: '+stamp(r.consentedAt)+' / '+r.consentVersion+(f.noticeAccepted?' / 비상주 고객 안내 확인함':'');
  const sms={sent:'발송 요청 완료',failed:'발송 실패',not_configured:'문자 발송 계정 연결 필요'};
  $('lead-sms-meta').textContent='문자 알림: '+(sms[r.notification?.sms]||'확인 필요');$('lead-expiry').textContent='보관 종료: '+stamp(r.expiresAt);dirty=false;
}
async function open(id){if(!leave())return;try{const result=await api('detail&id='+encodeURIComponent(id));current=result.record;renderDetail();await load();history.replaceState(null,'','/admin/inquiries/?id='+encodeURIComponent(id));}catch(error){notice(error.message,'error');}}
async function start(){
  $('lead-login').hidden=true;$('lead-workspace').hidden=false;$('lead-connection').hidden=false;$('lead-logout').hidden=false;
  const settings=await api('status');$('lead-integration-status').textContent='문자 알림: '+(settings.smsConfigured?'연결됨':'계정 연결 필요');await startOneDrive({csrf,canLeave:leave,initial:settings.oneDrive});
  await load();const id=new URLSearchParams(location.search).get('id');if(id)await open(id);
}
$('lead-service-filter').innerHTML='<option value="">모든 분야</option>'+services.map(v=>`<option>${esc(v)}</option>`).join('');
$('lead-status-filter').innerHTML='<option value="">모든 상태</option>'+statuses.map(v=>`<option>${esc(v)}</option>`).join('');$('lead-status').innerHTML=statuses.map(v=>`<option>${esc(v)}</option>`).join('');
$('lead-items').addEventListener('click',event=>{const target=event.target.closest('[data-lead]');if(target)open(target.dataset.lead);});
for(const id of ['lead-service-filter','lead-status-filter'])$(id).addEventListener('change',()=>{page=1;load().catch(error=>notice(error.message,'error'));});
$('lead-search').addEventListener('input',()=>{clearTimeout(timer);timer=setTimeout(()=>{page=1;load().catch(error=>notice(error.message,'error'));},350);});
$('lead-prev').addEventListener('click',()=>{if(page>1){page--;load().catch(error=>notice(error.message,'error'));}});$('lead-next').addEventListener('click',()=>{if(page<listState.pages){page++;load().catch(error=>notice(error.message,'error'));}});
$('lead-reload').addEventListener('click',()=>{if(leave())load().catch(error=>notice(error.message,'error'));});
$('lead-editor').addEventListener('input',()=>{dirty=true;});$('lead-editor').addEventListener('change',()=>{dirty=true;});
$('lead-editor').addEventListener('submit',async event=>{
  event.preventDefault();if(busy||!current||!$('lead-editor').reportValidity())return;busy=true;$('lead-fields').disabled=true;$('lead-save').disabled=true;notice('상담 기록을 저장하고 있습니다.');
  const changes={status:$('lead-status').value,assignee:$('lead-assignee').value,lastContactDate:$('lead-last-contact').value,notes:$('lead-notes').value,completed:$('lead-completed').checked,authorityChecked:$('lead-authority-state').value,authorityName:$('lead-authority-name').value,authorityDate:$('lead-authority-date').value,authorityResult:$('lead-authority-result').value};
  try{current=(await api('save',{id:current.id,revision:current.revision,changes})).record;renderDetail();await load();notice('상담 기록을 저장했습니다.','success');}catch(error){notice(error.message,'error');}finally{busy=false;$('lead-fields').disabled=false;$('lead-save').disabled=false;}
});
$('lead-delete').addEventListener('click',async()=>{if(busy||!current||!confirm('이 상담 접수 정보를 영구 삭제하시겠어요? 삭제 후 복원할 수 없습니다.'))return;busy=true;try{await api('delete',{id:current.id,revision:current.revision});current=null;dirty=false;$('lead-editor').hidden=true;$('lead-empty').hidden=false;history.replaceState(null,'','/admin/inquiries/');await load();notice('접수 정보를 삭제했습니다.','success');}catch(error){notice(error.message,'error');}finally{busy=false;}});
async function exportWorkbook(source){
  if(busy)return;if(dirty){notice('작성 중인 상담 기록을 먼저 저장해 주세요.','error');return;}
  busy=true;$('lead-export').disabled=true;$('lead-export-merge').disabled=true;
  try{
    const result=await saveInquiryWorkbook({csrf,source,picker:typeof window.showSaveFilePicker==='function'?window.showSaveFilePicker.bind(window):undefined});
    if(result.cancelled){notice('엑셀 저장을 취소했습니다.');return;}
    notice(result.saved?`같은 이름의 엑셀에 저장했습니다. 새 접수 ${result.added}건을 추가했습니다.`:'엑셀을 내려받았습니다. 원드라이브 폴더에 같은 이름으로 저장하고 바꾸기를 선택해 주세요.','success');
  }catch(error){notice(error.name==='NotAllowedError'?'파일 쓰기 권한이 없습니다. 엑셀을 닫고 저장할 파일을 다시 선택해 주세요.':error.message,'error');}
  finally{busy=false;$('lead-export').disabled=false;$('lead-export-merge').disabled=false;$('lead-export-source').value='';}
}
$('lead-export').addEventListener('click',()=>exportWorkbook());
$('lead-export-merge').addEventListener('click',()=>{if(!busy)$('lead-export-source').click();});
$('lead-export-source').addEventListener('change',()=>{const file=$('lead-export-source').files[0];if(file)exportWorkbook(file);});
$('lead-login-form').addEventListener('submit',async event=>{event.preventDefault();if(busy)return;busy=true;$('lead-login-submit').disabled=true;try{const result=await cms('login',{password:$('lead-password').value});csrf=result.csrf;$('lead-password').value='';await start();notice('상담 접수 내역을 확인할 수 있습니다.','success');}catch(error){notice(error.message,'error');}finally{busy=false;$('lead-login-submit').disabled=false;}});
$('lead-logout').addEventListener('click',async()=>{if(!leave())return;try{await cms('logout',{});current=null;csrf='';dirty=false;$('lead-details').innerHTML='';$('lead-editor').reset();showLogin();notice('로그아웃했습니다.');}catch(error){notice(error.message,'error');}});
window.addEventListener('beforeunload',event=>{if(dirty){event.preventDefault();event.returnValue='';}});
(async()=>{try{const session=await cms('status');csrf=session.csrf||'';if(session.authenticated){await start();notice('상담 접수와 진행 기록을 관리할 수 있습니다.');}else{showLogin(session.setupRequired);notice('관리자 비밀번호로 로그인해 주세요.');}}catch(error){showLogin();notice(error.message,'error');}})();

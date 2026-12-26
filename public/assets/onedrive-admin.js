const $=id=>document.getElementById(id);
let csrf='',canLeave=()=>true,connected=false,timer=null,polls=0;
async function api(action,body){const response=await fetch('/api/onedrive?action='+action,{method:body?'POST':'GET',credentials:'same-origin',cache:'no-store',headers:body?{'Content-Type':'application/json','X-CMS-CSRF':csrf}:undefined,body:body?JSON.stringify(body):undefined});const data=await response.json();if(!response.ok)throw Error(data.error||'원드라이브 연결을 확인해 주세요.');return data;}
function render(status){connected=status.connected;const names={setup_required:'Microsoft 연결 앱 준비 필요',approval_required:'Microsoft 계정 승인 필요',pending:'자동 저장 대기',connected:'자동 저장 연결됨',retry_required:'다시 전송 필요'};
  $('onedrive-status').textContent='원드라이브: '+(names[status.state]||'확인 필요');$('onedrive-account').textContent=status.account?'연결 계정: '+status.account:'';
  $('onedrive-detail').textContent=status.lastError?.message||(!status.configured?'계정 인증과 연결 앱 설정을 마친 후 자동 저장을 시작합니다.':status.connected?'새 상담을 자동으로 누적합니다. 같은 원드라이브 안에서 파일을 이동해도 연결을 유지합니다.':'Microsoft 계정을 연결하고 파일 쓰기 권한을 승인해 주세요.');
  const link=$('onedrive-file');link.hidden=!status.fileUrl;if(status.fileUrl){const u=new URL(status.fileUrl);if(u.protocol==='https:'&&['onedrive.live.com','1drv.ms'].includes(u.hostname)){link.href=u.href;link.textContent=status.fileName||'연결한 엑셀 열기';}else link.hidden=true;}
  $('onedrive-last').textContent=status.lastSyncedAt?'최근 저장: '+new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',dateStyle:'medium',timeStyle:'short'}).format(new Date(status.lastSyncedAt)):'';
  $('onedrive-conflict').textContent=status.conflicts?'엑셀과 홈페이지에서 서로 다르게 수정된 항목이 있습니다. 엑셀 입력은 보존했습니다.':'';
  $('onedrive-connect').disabled=!status.configured;$('onedrive-connect').textContent=status.connected?'Microsoft 계정 다시 연결':'Microsoft 계정 연결';$('onedrive-sync').disabled=!status.connected;
  if(status.state==='pending'&&polls++<6){clearTimeout(timer);timer=setTimeout(()=>refresh().catch(error=>{$('onedrive-detail').textContent=error.message;}),5000);}
}
async function refresh(){render(await api('status'));}
$('onedrive-connect').addEventListener('click',async()=>{if(!canLeave())return;$('onedrive-connect').disabled=true;try{const result=await api('connect',{});location.assign(result.url);}catch(error){$('onedrive-detail').textContent=error.message;$('onedrive-connect').disabled=false;}});
$('onedrive-sync').addEventListener('click',async()=>{if(!connected)return;$('onedrive-sync').disabled=true;try{await api('sync',{});polls=0;await refresh();}catch(error){$('onedrive-detail').textContent=error.message;$('onedrive-sync').disabled=false;}});
export async function startOneDrive(options){csrf=options.csrf;canLeave=options.canLeave;clearTimeout(timer);polls=0;if(options.initial)render(options.initial);else await refresh();if(new URLSearchParams(location.search).get('onedrive')==='denied')$('onedrive-detail').textContent='Microsoft 연결을 완료하지 못했습니다. 계정 인증과 파일 쓰기 승인을 확인한 뒤 다시 연결해 주세요.';}

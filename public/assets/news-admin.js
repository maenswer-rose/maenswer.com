(() => {
  'use strict';
  const $=id=>document.getElementById(id),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let csrf='',data=null,draft=null,dirty=false,busy=false;
  const selection=new URLSearchParams(location.search);
  function notice(message,type=''){const n=$('news-notice');n.textContent=message;n.className='notice '+type;}
  function login(setup=false){$('news-workspace').hidden=true;$('news-login').hidden=false;$('news-logout').hidden=true;$('news-login-help').textContent=setup?'먼저 기존 관리자 첫 접속 링크에서 비밀번호를 설정해 주세요.':'기존 글 관리와 같은 관리자 비밀번호를 사용합니다.';$('news-login-submit').disabled=setup;}
  async function api(action,body){
    const res=await fetch('/api/cms?action='+action,{method:body?'POST':'GET',credentials:'same-origin',cache:'no-store',headers:body?{'Content-Type':'application/json','X-CMS-CSRF':csrf}:undefined,body:body?JSON.stringify(body):undefined});
    const result=await res.json();if(!res.ok){if(res.status===401)login();const err=new Error(result.error||'요청을 완료하지 못했습니다.');err.status=res.status;throw err;}return result;
  }
  function leave(){return !busy&&(!dirty||confirm('저장하지 않은 내용이 있습니다. 다른 글로 이동하시겠어요?'));}
  function board(id){return data.boards.find(b=>b.id===id);}
  function postUrl(p){return p.board==='faq'?'/news/faq/#faq-'+p.id:`/news/${p.board}/${p.id}/`;}
  function setBusy(value){busy=value;$('news-fields').disabled=value||Boolean(draft?.deletedAt);for(const id of ['news-new','news-reload','news-save','news-delete','news-restore','news-logout','news-preview-button'])$(id).disabled=value;}
  async function load(keepId){
    data=await api('news');$('news-login').hidden=true;$('news-workspace').hidden=false;$('news-logout').hidden=false;
    const filter=$('news-board-filter'),chosen=filter.value==='all'?(selection.get('board')||'all'):filter.value;
    filter.innerHTML='<option value="all">모든 게시판</option>'+data.boards.map(b=>`<option value="${b.id}">${esc(b.label)}</option>`).join('');filter.value=board(chosen)?chosen:'all';
    renderList();const id=keepId||selection.get('post');if(id)open(id,true);
  }
  function renderList(){
    if(!data)return;const deleted=$('news-status-filter').value==='deleted',status=$('news-status-filter').value,b=$('news-board-filter').value,q=$('news-admin-search').value.trim().toLocaleLowerCase('ko-KR');
    const posts=(deleted?data.deleted:data.posts).filter(p=>(b==='all'||p.board===b)&&(['all','deleted'].includes(status)||p.status===status)&&(p.title+' '+p.body).toLocaleLowerCase('ko-KR').includes(q)).sort((a,b)=>Number(b.pinned)-Number(a.pinned)||String(b.updatedAt).localeCompare(String(a.updatedAt)));
    $('news-admin-count').textContent=`${posts.length}개의 글`;
    $('news-admin-items').innerHTML=posts.map(p=>`<button type="button" class="post-item${draft?.id===p.id?' is-current':''}" data-news-id="${p.id}"><span>${p.pinned?'[중요] ':''}${esc(p.title)}<small>${esc(board(p.board).label)} · ${esc(board(p.board).categories.find(c=>c.id===p.category)?.label)} · ${deleted?'삭제됨':p.status==='published'?'게시 중':'비공개 초안'}</small></span></button>`).join('')||'<p class="muted">해당 글이 없습니다.</p>';
  }
  function categories(){
    const b=board($('news-board').value);$('news-category').innerHTML=b.categories.map(c=>`<option value="${c.id}">${esc(c.label)}</option>`).join('');
    $('news-pin-field').hidden=b.id!=='notices';$('news-order-field').hidden=b.id!=='faq';if(b.id!=='notices')$('news-pinned').checked=false;
  }
  function renderEditor(){
    $('news-editor-empty').hidden=true;$('news-editor').hidden=false;$('news-preview').hidden=true;
    $('news-editor-heading').textContent=draft.deletedAt?'삭제한 글':draft.id?'글 수정':'새 글 작성';
    $('news-editor-status').textContent=draft.deletedAt?'삭제됨 · 복원하면 비공개 초안으로 돌아갑니다.':draft.status==='published'?'게시 중':'비공개 초안';
    $('news-board').innerHTML=data.boards.map(b=>`<option value="${b.id}">${esc(b.label)}</option>`).join('');$('news-board').value=draft.board;categories();
    $('news-category').value=draft.category;$('news-title').value=draft.title;$('news-body').value=draft.body;$('news-status').value=draft.status;$('news-pinned').checked=draft.pinned;$('news-sort-order').value=draft.sortOrder||1;
    $('news-delete').hidden=!draft.id||Boolean(draft.deletedAt);$('news-restore').hidden=!draft.deletedAt;$('news-save').hidden=Boolean(draft.deletedAt);
    $('news-public-link').hidden=!draft.id||draft.status!=='published'||Boolean(draft.deletedAt);if(draft.id)$('news-public-link').href=postUrl(draft);
    $('news-fields').disabled=Boolean(draft.deletedAt);renderList();
  }
  function open(id,force=false){if(!force&&!leave())return;const post=[...data.posts,...data.deleted].find(p=>p.id===id);if(!post)return;draft=structuredClone(post);dirty=false;renderEditor();history.replaceState(null,'','/admin/news/?post='+encodeURIComponent(id));}
  function collect(){return {...draft,board:$('news-board').value,category:$('news-category').value,title:$('news-title').value.trim(),body:$('news-body').value.trim(),status:$('news-status').value,pinned:$('news-pinned').checked,sortOrder:Number($('news-sort-order').value)||1};}
  $('news-editor').addEventListener('input',()=>{dirty=true;});$('news-editor').addEventListener('change',()=>{dirty=true;});
  $('news-board').addEventListener('change',categories);
  $('news-admin-items').addEventListener('click',event=>{const item=event.target.closest('[data-news-id]');if(item)open(item.dataset.newsId);});
  for(const id of ['news-board-filter','news-status-filter'])$(id).addEventListener('change',renderList);
  $('news-admin-search').addEventListener('input',renderList);
  $('news-new').addEventListener('click',()=>{if(!leave())return;const b=board($('news-board-filter').value)||data.boards[0];draft={id:'',board:b.id,category:b.categories[0].id,title:'',body:'',status:'draft',pinned:false,sortOrder:Math.min(9999,1+Math.max(0,...data.posts.filter(p=>p.board==='faq').map(p=>p.sortOrder||0)))};dirty=false;renderEditor();history.replaceState(null,'','/admin/news/');$('news-title').focus();});
  $('news-reload').addEventListener('click',async()=>{if(!leave())return;setBusy(true);try{await load(draft?.id);notice('최신 목록을 불러왔습니다.');}catch(err){notice(err.message,'error');}finally{setBusy(false);}});
  $('news-editor').addEventListener('submit',async event=>{
    event.preventDefault();if(busy||!$('news-editor').reportValidity())return;const post=collect();setBusy(true);notice('글을 저장하고 있습니다.');
    try{const result=await api('news-save',{post,version:data.version});dirty=false;await load(result.post.id);notice(result.post.status==='published'?'저장했습니다. 홈페이지에 반영되었습니다.':'비공개 초안을 저장했습니다.','success');}catch(err){notice(err.message,'error');}finally{setBusy(false);}
  });
  async function deletion(restore){
    if(busy||!draft?.id)return;if(!restore&&!confirm('이 글을 삭제하시겠어요? 공개 목록에서 빠지며, 삭제한 글 목록에서 복원할 수 있습니다.'))return;
    setBusy(true);try{await api(restore?'news-restore':'news-delete',{id:draft.id,version:data.version});dirty=false;const id=draft.id;$('news-status-filter').value=restore?'draft':'deleted';await load(id);notice(restore?'비공개 초안으로 복원했습니다. 내용을 확인한 뒤 공개 발행할 수 있습니다.':'글을 삭제했습니다. 삭제한 글 목록에서 복원할 수 있습니다.','success');}catch(err){notice(err.message,'error');}finally{setBusy(false);}
  }
  $('news-delete').addEventListener('click',()=>deletion(false));$('news-restore').addEventListener('click',()=>deletion(true));
  $('news-preview-button').addEventListener('click',()=>{if(!draft)return;const p=collect();$('news-preview-title').textContent=p.title||'제목 없음';$('news-preview-body').textContent=p.body;$('news-preview-category').textContent=board(p.board).label+' · '+board(p.board).categories.find(c=>c.id===p.category).label;$('news-preview').hidden=false;$('news-preview').scrollIntoView({block:'start'});});
  $('news-preview-close').addEventListener('click',()=>{$('news-preview').hidden=true;});
  $('news-login-form').addEventListener('submit',async event=>{event.preventDefault();if(busy)return;busy=true;$('news-login-submit').disabled=true;try{const result=await api('login',{password:$('news-password').value});csrf=result.csrf;$('news-password').value='';await load();notice('로그인했습니다. 관리할 글을 선택해 주세요.','success');}catch(err){notice(err.message,'error');}finally{busy=false;$('news-login-submit').disabled=false;}});
  $('news-logout').addEventListener('click',async()=>{if(!leave())return;setBusy(true);try{await api('logout',{});dirty=false;draft=null;csrf='';login();notice('로그아웃했습니다.');}catch(err){notice(err.message,'error');}finally{setBusy(false);}});
  window.addEventListener('beforeunload',event=>{if(dirty){event.preventDefault();event.returnValue='';}});
  (async()=>{try{const status=await api('status');csrf=status.csrf||'';if(status.authenticated){await load();notice('소식·안내를 작성하고 수정할 수 있습니다.');}else{login(status.setupRequired);notice(status.setupRequired?'기존 관리자 첫 접속 링크에서 설정을 마쳐 주세요.':'관리자 비밀번호로 로그인해 주세요.');}}catch(err){login();notice(err.message,'error');}})();
})();

(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const e=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let csrf='',data=null,draft=null,dirty=false,page=1,busy=false;
  const fragment=new URLSearchParams(location.hash.slice(1));let setupToken=fragment.get('setup')||'';
  if(setupToken)history.replaceState(null,'',location.pathname+location.search);
  function notice(message,type=''){const n=$('notice');n.textContent=message;n.className='notice '+type;}
  async function api(action,body){
    const response=await fetch('/api/cms?action='+action,{method:body?'POST':'GET',credentials:'same-origin',cache:'no-store',headers:body?{'Content-Type':'application/json','X-CMS-CSRF':csrf}:undefined,body:body?JSON.stringify(body):undefined});
    const html=(response.headers.get('content-type')||'').includes('text/html');
    const result=html?await response.text():await response.json();
    if(!response.ok)throw Error(typeof result==='object'?result.error:'요청을 완료하지 못했습니다.');return result;
  }
  function canLeave(){return !dirty||confirm('저장하지 않은 수정 내용이 있습니다. 다른 글을 여시겠어요?');}
  function category(id){return data.categories.find(c=>c.id===id)||data.categories[0];}
  function showLogin(setupRequired){
    $('login-panel').hidden=false;$('workspace').hidden=true;
    $('login-heading').textContent=setupRequired?'관리자 첫 비밀번호 설정':'관리자 로그인';
    $('login-description').textContent=setupRequired?(setupToken?'12자 이상의 비밀번호를 정하면 바로 글 관리를 시작할 수 있습니다.':'안내받은 첫 접속 링크를 열어 비밀번호를 설정해 주세요.'):'로그인하면 게시된 글과 사진·동영상을 바로 수정할 수 있습니다.';
    $('login-submit').textContent=setupRequired?'비밀번호 설정하고 시작':'로그인';
    $('login-submit').disabled=setupRequired&&!setupToken;
    $('login-password').minLength=setupRequired?12:1;
    $('login-password').autocomplete=setupRequired?'new-password':'current-password';
    $('login-form').dataset.setup=String(setupRequired);
    for(const id of ['password-button','logout-button'])$(id).hidden=true;
  }
  async function load(keepSlug){
    data=await api('posts');$('login-panel').hidden=true;$('workspace').hidden=false;
    for(const id of ['password-button','logout-button'])$(id).hidden=false;
    const chosen=$('category-filter').value;
    $('category-filter').innerHTML='<option value="all">모든 카테고리</option>'+data.categories.map(c=>`<option value="${e(c.id)}">${e(c.label)}</option>`).join('');
    $('category-filter').value=chosen||'all';
    renderList();
    const slug=keepSlug||new URLSearchParams(location.search).get('post');
    if(slug&&data.posts.some(p=>p.slug===slug))selectPost(slug,true);
  }
  function filtered(){const q=$('post-search').value.trim().toLocaleLowerCase('ko-KR'),cat=$('category-filter').value;return data.posts.filter(p=>(cat==='all'||p.category===cat)&&p.title.toLocaleLowerCase('ko-KR').includes(q)).sort((a,b)=>String(b.dateModified||'').localeCompare(String(a.dateModified||'')));}
  function renderList(){
    if(!data)return;const posts=filtered(),size=Number($('list-size').value),pages=Math.max(1,Math.ceil(posts.length/size));page=Math.min(page,pages);
    $('post-count').textContent=`${posts.length}편`;$('page-label').textContent=`${page} / ${pages}`;$('previous-page').disabled=page===1;$('next-page').disabled=page===pages;
    $('post-items').innerHTML=posts.slice((page-1)*size,page*size).map(p=>{const image=p.thumbnail||p.images?.find(i=>i.kind!=='video'&&i.placement==='hero');return `<button type="button" class="post-item${p.slug===draft?.slug?' is-current':''}" data-slug="${e(p.slug)}">${image?`<img src="${e(image.src)}" alt="" loading="lazy">`:''}<span>${e(p.title)}<small>${e(category(p.category).label)} · ${data.publishedSlugs.includes(p.slug)?'게시 중':'비공개 초안'}</small></span></button>`;}).join('')||'<p class="muted">해당 글이 없습니다.</p>';
    $('post-items').querySelectorAll('[data-slug]').forEach(button=>button.addEventListener('click',()=>selectPost(button.dataset.slug)));
  }
  function selectPost(slug,force=false){
    if((busy&&!force)||(!force&&!canLeave()))return;
    draft=structuredClone(data.posts.find(p=>p.slug===slug));if(!draft)return;
    dirty=false;renderEditor();renderList();
    history.replaceState(null,'','/admin/?post='+encodeURIComponent(slug));
    if(matchMedia('(max-width:720px)').matches)$('editor-form').scrollIntoView({behavior:'smooth'});
  }
  function topicOptions(){const c=category($('field-category').value);$('field-topic').innerHTML=c.topics.map(t=>`<option value="${e(t.id)}">${e(t.label)}</option>`).join('');}
  function renderEditor(){
    $('empty-editor').hidden=true;$('editor-form').hidden=false;
    const published=data.publishedSlugs.includes(draft.slug);
    $('post-status').textContent=published?'게시 중 · 저장 즉시 반영':'비공개 초안';
    $('editor-heading').textContent=published?'게시글 수정':'새 글 작성';
    $('save-help').textContent=published?'수정 저장을 누르면 현재 게시된 글이 바로 바뀝니다.':'초안 저장 후 공개 발행을 누르면 블로그에 올라갑니다. 매일 자동 연재는 먼저 공개 발행됩니다.';
    $('save-button').textContent=published?'수정 저장':'초안 저장';$('publish-button').hidden=published;$('unpublish-button').hidden=!published;
    $('field-category').innerHTML=data.categories.map(c=>`<option value="${e(c.id)}">${e(c.label)}</option>`).join('');$('field-category').value=draft.category;topicOptions();$('field-topic').value=draft.topic;
    for(const k of ['title','description','lede','takeaway','inquiry','editorialNote'])$('field-'+k).value=draft[k]||'';
    $('field-tags').value=(draft.tags||[]).join(', ');
    const thumb=draft.thumbnail||draft.images?.find(i=>i.kind!=='video'&&i.placement==='hero');
    $('thumbnail-preview').innerHTML=thumb?`<img src="${e(thumb.src)}" alt="${e(thumb.alt)}">`:'<p class="muted">대표 이미지를 등록해 주세요.</p>';
    $('thumbnail-alt').value=thumb?.alt||'';$('thumbnail-caption').value=thumb?.caption||thumb?.sourceLabel||'';
    $('sections-editor').innerHTML=(draft.sections||[]).map((s,i)=>`<section class="editor-card section-fields" data-section="${i}"><div class="section-heading"><h3>본문 ${i+1}</h3><button type="button" data-remove-section="${i}" class="secondary small">소제목 삭제</button></div><label>소제목<input data-part="title" value="${e(s.title)}" maxlength="200" required></label><label>본문 · 문단 사이는 빈 줄<textarea data-part="paragraphs" rows="7">${e((s.paragraphs||[]).join('\n\n'))}</textarea></label><details><summary>목록·표·강조 문장</summary><label>목록 · 한 줄에 한 항목<textarea data-part="bullets" rows="3">${e((s.bullets||[]).join('\n'))}</textarea></label><label>강조 문장<textarea data-part="template" rows="2">${e(s.template||'')}</textarea></label><label>표 · 열은 탭으로, 행은 줄바꿈으로 구분<textarea data-part="table" rows="4">${e(s.table?[s.table.columns,...s.table.rows].map(r=>r.join('\t')).join('\n'):'')}</textarea></label><label>출처 번호 · 쉼표로 구분<input data-part="refs" value="${e((s.refs||[]).join(', '))}"></label></details><label class="media-drop" data-drop="section">이 본문 아래에 사진·동영상 추가 · 끌어 놓기 또는 선택<input type="file" multiple data-section-file accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"></label><div class="media-count">${(draft.images||[]).filter(m=>m.placement===s.id).map(m=>e(m.alt)).join(" · ")}</div></section>`).join('');
    $('new-image-placement').innerHTML='<option value="hero">글 첫 화면</option>'+draft.sections.map(s=>`<option value="${e(s.id)}">${e(s.title)}</option>`).join('');
    $('images-editor').innerHTML=(draft.images||[]).map((image,i)=>{
      const video=image.kind==='video',label=video?'동영상':'사진';
      const media=video?`<video controls playsinline preload="metadata" src="${e(image.src)}#t=0.1" aria-label="${e(image.alt)}"></video>`:`<img src="${e(image.src)}" alt="${e(image.alt)}">`;
      return `<div class="image-card" data-image="${i}"><div>${media}<label class="file-button">교체<input type="file" data-replace-image="${i}" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"></label><button type="button" data-remove-image="${i}" class="secondary small">제거</button></div><div><label>${label} 위치<select data-image-part="placement">${[{id:'hero',title:'글 첫 화면'},...draft.sections].map((section,j)=>`<option value="${e(section.id)}" ${image.placement===section.id?'selected':''}>${e(section.title||'본문 '+j)}</option>`).join('')}</select></label><label>${label} 설명<input data-image-part="alt" value="${e(image.alt)}" maxlength="400"></label><label>아래 설명<textarea data-image-part="caption" rows="2">${e(image.caption||'')}</textarea></label><label>표시 문구<input data-image-part="disclosure" value="${e(image.disclosure||'')}"></label></div></div>`;
    }).join('');
    $('sources-editor').innerHTML='<h3>근거 자료</h3>'+(draft.sources||[]).map((s,i)=>`<div class="source-row" data-source="${i}"><label>자료 이름<input data-source-part="title" value="${e(s.title)}"></label><label>자료 주소<input data-source-part="url" type="url" value="${e(s.url)}"></label><label>근거·발췌<textarea data-source-part="note" rows="2">${e(s.note||'')}</textarea></label><button type="button" data-remove-source="${i}" class="secondary small">출처 제거</button></div>`).join('');
    $('faq-editor').innerHTML='<h3>자주 묻는 질문</h3>'+(draft.faq||[]).map((f,i)=>`<div class="faq-row" data-faq="${i}"><label>질문<input data-faq-part="question" value="${e(f.question)}"></label><label>답변<textarea data-faq-part="answer" rows="3">${e(f.answer)}</textarea></label><button type="button" data-remove-faq="${i}" class="secondary small">질문 제거</button></div>`).join('');
    $('view-published').href='/blog/'+draft.slug+'/';$('view-published').hidden=!published;
    showTab(false);
  }
  function collect(){
    const p=structuredClone(draft);
    for(const k of ['title','description','lede','takeaway','inquiry','editorialNote'])p[k]=$('field-'+k).value.trim();
    p.category=$('field-category').value;p.topic=$('field-topic').value;p.tags=$('field-tags').value.split(/[,，]/).map(s=>s.trim().replace(/^#/, '')).filter(Boolean);
    p.sections=[...$('sections-editor').querySelectorAll('[data-section]')].map(element=>{
      const s={...p.sections[Number(element.dataset.section)]},part=k=>element.querySelector(`[data-part="${k}"]`).value.trim();
      s.title=part('title');s.paragraphs=part('paragraphs')?part('paragraphs').split(/\n\s*\n/):[];
      const bullets=part('bullets');if(bullets)s.bullets=bullets.split('\n').map(s=>s.trim()).filter(Boolean);else delete s.bullets;
      const template=part('template');if(template)s.template=template;else delete s.template;
      const table=part('table');if(table){const rows=table.split('\n').map(r=>r.split('\t'));s.table={columns:rows[0],rows:rows.slice(1)};}else delete s.table;
      const refs=part('refs');if(refs)s.refs=refs.split(',').map(s=>Number(s.trim()));else delete s.refs;
      return s;
    });
    p.images=[...$('images-editor').querySelectorAll('[data-image]')].map(el=>{const image={...p.images[Number(el.dataset.image)]};for(const k of ['alt','caption','disclosure','placement'])image[k]=el.querySelector(`[data-image-part="${k}"]`).value.trim();return image;});
    const thumb=p.thumbnail||p.images.find(i=>i.kind!=='video'&&i.placement==='hero');
    if(thumb)p.thumbnail={...thumb,placement:'hero',kind:'cover',alt:$('thumbnail-alt').value.trim(),caption:$('thumbnail-caption').value.trim(),sourceLabel:$('thumbnail-caption').value.trim()};
    p.sources=[...$('sources-editor').querySelectorAll('[data-source]')].map(el=>Object.fromEntries(['title','url','note'].map(k=>[k,el.querySelector(`[data-source-part="${k}"]`).value.trim()]))).filter(s=>s.title||s.url);
    p.faq=[...$('faq-editor').querySelectorAll('[data-faq]')].map(el=>Object.fromEntries(['question','answer'].map(k=>[k,el.querySelector(`[data-faq-part="${k}"]`).value.trim()]))).filter(f=>f.question||f.answer);
    return p;
  }
  function showTab(preview){$('edit-fields').hidden=preview;$('preview-panel').hidden=!preview;$('edit-tab').setAttribute('aria-selected',String(!preview));$('preview-tab').setAttribute('aria-selected',String(preview));}
  async function save(intent='save'){
    if(busy)return;if(!$('editor-form').reportValidity())return;busy=true;
    $('save-button').disabled=true;notice('수정 내용을 저장하고 있습니다.');
    try{const post=collect(),result=await api('save',{post,version:data.version,intent});dirty=false;await load(result.post.slug);notice(result.published?'저장했습니다. 게시글에 바로 반영되었습니다.':'초안을 저장했습니다.','success');}
    catch(err){notice(err.message,'error');}finally{busy=false;$('save-button').disabled=false;}
  }
  async function preview(){if(busy)return;try{notice('미리보기를 만들고 있습니다.');const html=await api('preview',{post:collect()});$('preview-frame').srcdoc=html;showTab(true);notice('미리보기입니다. 저장 전 수정 내용은 아직 게시글에 반영되지 않았습니다.');}catch(err){notice(err.message,'error');}}
  function videoInfo(file){
    return new Promise((resolve,reject)=>{
      const v=document.createElement('video'),url=URL.createObjectURL(file);
      const finish=()=>{clearTimeout(timer);URL.revokeObjectURL(url);};
      const fail=()=>{finish();reject(Error('이 브라우저에서 영상을 재생할 수 없습니다. H.264 MP4로 변환한 뒤 올려 주세요.'));};
      const timer=setTimeout(fail,20000);
      v.onerror=fail;
      v.onloadedmetadata=()=>{if(!v.videoWidth||!v.videoHeight)return fail();finish();resolve({width:v.videoWidth,height:v.videoHeight});};
      v.preload='metadata';v.src=url;
    });
  }
  async function sendVideo(file,alt,status){
    if(file.size>100*1024*1024)throw Error('동영상은 한 개당 100MB 이하로 올려 주세요.');
    const info=await videoInfo(file),step=2*1024*1024;
    let result;
    for(let offset=0;offset<file.size;offset+=step){
      const data=await new Promise((resolve,reject)=>{
        const reader=new FileReader();reader.onerror=()=>reject(Error('파일 읽기 실패'));
        reader.onload=()=>resolve(reader.result.split(',')[1]);reader.readAsDataURL(file.slice(offset,offset+step));
      });
      result=await api('video-part',{id:result?.id,data,index:offset/step,size:file.size,mime:file.type});
      status(Math.min(100,Math.round((offset+step)*100/file.size))+'%');
    }
    return {...info,kind:'video',src:result.src,alt,caption:'',disclosure:''};
  }
  async function sendPhoto(file,alt){
    const image=await createImageBitmap(file),scale=Math.min(1,1800/Math.max(image.width,image.height));
    const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));
    canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);image.close();
    let encoded;
    for(const quality of [.86,.72,.55,.4]){
      encoded=canvas.toDataURL('image/webp',quality).split(',')[1];
      if(encoded.length<=2800000)break;
    }
    return api('upload',{data:encoded,mime:'image/webp',alt});
  }
  async function upload(files,target){
    if(!draft||busy||!files.length)return;
    const panel=$('upload-status'),form=$('editor-form');
    let count=0,problem='';
    busy=true;panel.hidden=false;form.inert=true;
    try{
      draft=collect();draft.images||=[];
      for(const file of files){
        const video=['video/mp4','video/webm'].includes(file.type);
        if(video&&target==='thumbnail')throw Error('썸네일에는 사진을 넣어 주세요.');
        if(!video&&!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('JPG·PNG·WebP 사진이나 MP4·WebM 동영상을 선택해 주세요.');
        const alt=file.name.replace(/\.[^.]+$/,'').slice(0,400)||'첨부 파일';
        const status=value=>panel.textContent=`올리는 중 · ${count+1}/${files.length}  ${value}`;
        status(file.name);
        const result=video?await sendVideo(file,alt,status):await sendPhoto(file,alt);
        if(target==='thumbnail')draft.thumbnail={...result,kind:'cover',sourceLabel:'대표가 등록한 사진'};
        else if(typeof target==='number')draft.images[target]={...result,placement:draft.images[target].placement};
        else draft.images.push({...result,placement:target});
        count++;dirty=true;
      }
    }catch(err){problem=err.message;}
    finally{busy=false;form.inert=false;if(count)renderEditor();panel.hidden=true;}
    const msg=(count?count+'개를 넣었습니다. 수정 저장을 눌러 주세요. ':'')+problem;
    notice(msg,problem?'error':'success');
    panel.textContent=msg;panel.hidden=false;
    setTimeout(()=>{if(!busy&&panel.textContent===msg)panel.hidden=true;},5000);
  }
  function fileSelection(input,target){
    const files=Array.from(input.files);input.value='';upload(files,target);
  }
  $('sections-editor').addEventListener('change',event=>{
    if(event.target.matches('[data-section-file]'))fileSelection(event.target,draft.sections[Number(event.target.closest('[data-section]').dataset.section)].id);
  });
  const zone=el=>el.closest('[data-drop],[data-section],#images-editor');
  function clearDrop(){document.querySelectorAll('.drop-hover').forEach(el=>el.classList.remove('drop-hover'));}
  document.addEventListener('dragover',event=>{
    if(!event.dataTransfer.types.includes('Files'))return;
    event.preventDefault();clearDrop();
    const box=zone(event.target);if(box&&!busy)box.classList.add('drop-hover');
  });
  document.addEventListener('dragleave',clearDrop);
  document.addEventListener('drop',event=>{
    clearDrop();if(!event.dataTransfer.files.length)return;
    event.preventDefault();const box=zone(event.target);if(!box||busy||!draft)return;
    const section=box.closest('[data-section]'),thumb=box.dataset.drop==='thumbnail';
    const target=thumb?'thumbnail':section?draft.sections[Number(section.dataset.section)].id:$('new-image-placement').value;
    const files=Array.from(event.dataTransfer.files);upload(thumb?files.slice(0,1):files,target);
  });
  $('login-form').addEventListener('submit',async event=>{event.preventDefault();if(busy)return;busy=true;try{const action=event.currentTarget.dataset.setup==='true'?'setup':'login';const result=await api(action,{password:$('login-password').value,...(action==='setup'?{setupToken}:{})});csrf=result.csrf;setupToken='';$('login-password').value='';await load();notice('로그인했습니다. 게시된 글을 선택해 바로 수정하세요.','success');}catch(err){notice(err.message,'error');}finally{busy=false;}});
  $('editor-form').addEventListener('submit',event=>{event.preventDefault();save();});
  $('editor-form').addEventListener('input',()=>{dirty=true;});
  $('field-category').addEventListener('change',()=>{topicOptions();dirty=true;});
  for(const id of ['post-search','category-filter','list-size'])$(id).addEventListener(id==='post-search'?'input':'change',()=>{page=1;renderList();});
  $('previous-page').addEventListener('click',()=>{page--;renderList();});$('next-page').addEventListener('click',()=>{page++;renderList();});
  $('new-post').addEventListener('click',()=>{if(busy||!canLeave())return;draft={slug:'post-'+Date.now(),title:'',description:'',lede:'',category:'story',topic:'founder',status:'draft',sections:[{id:'section-1',title:'',paragraphs:[]}],images:[],sources:[],faq:[],tags:[],inquiry:'창업·브랜딩 코칭',takeaway:''};renderEditor();dirty=true;});
  $('add-section').addEventListener('click',()=>{draft=collect();draft.sections.push({id:'section-'+crypto.randomUUID().slice(0,8),title:'새 소제목',paragraphs:[]});renderEditor();dirty=true;});
  $('sections-editor').addEventListener('click',event=>{const b=event.target.closest('[data-remove-section]');if(!b)return;draft=collect();const removed=draft.sections.splice(Number(b.dataset.removeSection),1)[0];draft.images=draft.images.filter(i=>i.placement!==removed.id);renderEditor();dirty=true;});
  $('images-editor').addEventListener('change',event=>{const input=event.target.closest('[data-replace-image]');if(input)fileSelection(input,Number(input.dataset.replaceImage));});
  $('images-editor').addEventListener('click',event=>{const b=event.target.closest('[data-remove-image]');if(b){draft=collect();draft.images.splice(Number(b.dataset.removeImage),1);renderEditor();dirty=true;}});
  $('thumbnail-file').addEventListener('change',event=>fileSelection(event.target,'thumbnail'));
  $('new-image-file').addEventListener('change',event=>fileSelection(event.target,$('new-image-placement').value));
  $('add-source').addEventListener('click',()=>{draft=collect();draft.sources.push({title:'',url:'',note:''});renderEditor();dirty=true;});
  $('sources-editor').addEventListener('click',event=>{const b=event.target.closest('[data-remove-source]');if(b){draft=collect();draft.sources.splice(Number(b.dataset.removeSource),1);renderEditor();dirty=true;}});
  $('add-faq').addEventListener('click',()=>{draft=collect();draft.faq.push({question:'',answer:''});renderEditor();dirty=true;});
  $('faq-editor').addEventListener('click',event=>{const b=event.target.closest('[data-remove-faq]');if(b){draft=collect();draft.faq.splice(Number(b.dataset.removeFaq),1);renderEditor();dirty=true;}});
  $('preview-button').addEventListener('click',preview);$('preview-tab').addEventListener('click',preview);$('edit-tab').addEventListener('click',()=>showTab(false));
  $('publish-button').addEventListener('click',()=>save('publish'));
  $('unpublish-button').addEventListener('click',()=>{if(confirm('이 글을 비공개로 바꾸시겠어요?'))save('unpublish');});
  $('logout-button').addEventListener('click',async()=>{if(!canLeave())return;try{await api('logout',{});csrf='';dirty=false;draft=null;showLogin(false);notice('로그아웃했습니다.');}catch(err){notice(err.message,'error');}});
  $('password-button').addEventListener('click',()=>{$('password-panel').hidden=false;});$('password-cancel').addEventListener('click',()=>{$('password-panel').hidden=true;});
  $('password-form').addEventListener('submit',async event=>{event.preventDefault();try{const body=Object.fromEntries(new FormData(event.currentTarget));const result=await api('password',body);csrf=result.csrf;event.currentTarget.reset();$('password-panel').hidden=true;notice('비밀번호를 변경했습니다.','success');}catch(err){notice(err.message,'error');}});
  window.addEventListener('beforeunload',event=>{if(dirty||busy){event.preventDefault();event.returnValue='';}});
  (async()=>{try{const status=await api('status');if(status.authenticated){csrf=status.csrf;await load();notice('게시된 글을 선택해 바로 수정할 수 있습니다.');}else{showLogin(status.setupRequired);notice(status.setupRequired?'관리자 첫 설정을 진행해 주세요.':'관리자 비밀번호로 로그인해 주세요.');}}catch(err){notice(err.message,'error');}})();
})();

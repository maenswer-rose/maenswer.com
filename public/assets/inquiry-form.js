import {detailFields,serviceGroup,fieldVisible,permitNotice} from './inquiry-schema.js';
const form=document.getElementById('contact-form');
if(form){
  const $=id=>document.getElementById(id),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let challenge=null,busy=false,group='',drafts={};
  function status(message,error=false){$('inquiry-status').textContent=message;$('inquiry-status').classList.toggle('is-error',error);}
  function detailsValues(){return Object.fromEntries((detailFields[group]||[]).map(f=>[f.key,$('detail-'+f.key)?.value||'']));}
  function conditional(){
    const values=detailsValues();
    for(const field of detailFields[group]||[]){const el=$('detail-'+field.key),show=fieldVisible(field,values);el.closest('label').hidden=!show;el.disabled=!show;el.required=show&&Boolean(field.required);}
    const virtual=group==='virtual';$('inquiry-permit-notice').hidden=!virtual;$('inquiry-notice-accepted').disabled=!virtual;$('inquiry-notice-accepted').required=virtual;
  }
  function detailMarkup(field,value){
    const id='detail-'+field.key,required=field.required?' <span class="required-mark">*</span>':' <span class="optional-mark">선택</span>';
    let control;
    if(field.options)control=`<select id="${id}" name="${field.key}"><option value="">선택해 주세요</option>${field.options.map(v=>`<option${v===value?' selected':''}>${esc(v)}</option>`).join('')}</select>`;
    else if(field.type==='textarea')control=`<textarea id="${id}" name="${field.key}" rows="3" maxlength="${field.max||1000}" placeholder="${esc(field.placeholder||'')}">${esc(value)}</textarea>`;
    else control=`<input id="${id}" name="${field.key}" type="${field.type||'text'}" value="${esc(value)}"${field.type==='number'?' min="1" max="9999" step="1" inputmode="numeric"':''}${!['date','time','number'].includes(field.type)?` maxlength="${field.max||300}"`:''} placeholder="${esc(field.placeholder||'')}">`;
    return `<label${field.type==='textarea'?' class="inquiry-full"':''} for="${id}">${esc(field.label)}${required}${control}</label>`;
  }
  function renderDetails(){
    if(group)drafts[group]=detailsValues();group=serviceGroup($('inquiry-type').value);
    const fields=detailFields[group]||[],values=drafts[group]||{};
    $('inquiry-details').innerHTML=fields.map(field=>detailMarkup(field,values[field.key]||'')).join('');
    $('inquiry-service-details').hidden=!fields.length;$('inquiry-detail-title').textContent=$('inquiry-type').value+' 상담 정보';conditional();
  }
  function contactTime(){const direct=$('inquiry-contact-time').value==='직접 입력';$('inquiry-time-detail-label').hidden=!direct;$('inquiry-time-detail').disabled=!direct;$('inquiry-time-detail').required=direct;}
  async function prepare(){try{const res=await fetch('/api/inquiries?action=challenge',{cache:'no-store',credentials:'same-origin'}),body=await res.json();if(!res.ok)throw Error(body.error||'신청서를 준비하지 못했습니다.');challenge=body.challenge;$('inquiry-submit').disabled=false;status('');}catch(error){status(error.message+' 전화나 메시지로 문의해 주세요.',true);}}
  $('inquiry-permit-copy').textContent=permitNotice;
  $('inquiry-type').addEventListener('change',renderDetails);$('inquiry-details').addEventListener('change',conditional);$('inquiry-contact-time').addEventListener('change',contactTime);
  $('inquiry-contact-way').addEventListener('change',()=>{$('inquiry-email').required=$('inquiry-contact-way').value==='이메일';});
  form.addEventListener('submit',async event=>{
    event.preventDefault();if(busy||!challenge||!form.reportValidity())return;
    const common=new FormData(form),source=new URLSearchParams(location.search),values=Object.fromEntries(['service','name','phone','company','email','contactTime','contactTimeDetail','preferredChannel','message'].map(key=>[key,common.get(key)||'']));
    values.details=detailsValues();values.consent=$('inquiry-consent').checked;values.noticeAccepted=$('inquiry-notice-accepted').checked;values.source=location.pathname+' | '+(source.get('source')||source.get('utm_source')||'홈페이지');
    busy=true;$('inquiry-submit').disabled=true;$('inquiry-fields').disabled=true;form.setAttribute('aria-busy','true');status('상담 신청을 접수하고 있습니다.');
    try{
      const response=await fetch('/api/inquiries?action=submit',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({challenge,values,website:common.get('website')||''}),signal:AbortSignal.timeout(30000)}),result=await response.json();
      if(!response.ok)throw Error(result.error||'접수하지 못했습니다. 잠시 후 다시 시도해 주세요.');
      form.hidden=true;$('inquiry-success').hidden=false;$('inquiry-receipt').textContent='접수 확인번호: '+result.id.replace('lead_','').slice(0,17);$('inquiry-success').focus();
    }catch(error){status(error.name==='TimeoutError'?'접수 확인이 지연되고 있습니다. 같은 내용으로 다시 누르면 중복 없이 확인합니다.':error.message,true);}
    finally{busy=false;$('inquiry-submit').disabled=false;$('inquiry-fields').disabled=false;form.removeAttribute('aria-busy');}
  });
  $('inquiry-new').addEventListener('click',async()=>{form.reset();drafts={};group='';renderDetails();contactTime();$('inquiry-email').required=false;form.hidden=false;$('inquiry-success').hidden=true;challenge=null;$('inquiry-submit').disabled=true;await prepare();$('inquiry-type').focus();});
  renderDetails();contactTime();prepare();
}

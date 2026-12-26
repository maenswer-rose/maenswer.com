export const workbookName='맨써컴퍼니_상담접수관리_양식.xlsx';
const workbookType='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const maxBytes=4_000_000;
const downloadBlob=(blob,name)=>{const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};

export async function saveInquiryWorkbook({csrf,picker,source,request=fetch,download=downloadBlob}){
  let handle,original=source;
  if(picker&&!source){
    try{handle=await picker({id:'maenswer-consultation-workbook',suggestedName:workbookName,types:[{description:'상담 관리 엑셀',accept:{[workbookType]:['.xlsx']}}],excludeAcceptAllOption:true});}
    catch(error){if(error.name==='AbortError')return {cancelled:true};throw error;}
    if(handle.name!==workbookName)throw Error('파일 이름을 '+workbookName+'로 지정해 주세요.');
    original=await handle.getFile();
  }
  if(original?.size>maxBytes)throw Error('4MB 이하의 상담 엑셀을 선택해 주세요.');
  const existing=original?.size>0;
  const response=await request('/api/inquiries?action=export-xlsx',{method:existing?'POST':'GET',credentials:'same-origin',cache:'no-store',...(existing?{headers:{'Content-Type':'application/octet-stream','X-CMS-CSRF':csrf},body:original}:{})});
  if(!response.ok){let message;try{message=(await response.json()).error;}catch{}throw Error(message||'엑셀을 준비하지 못했습니다. 기존 파일은 유지됩니다.');}
  if(response.headers.get('content-type')?.split(';')[0]!==workbookType)throw Error('엑셀 응답을 확인하지 못했습니다. 기존 파일은 유지됩니다.');
  const blob=await response.blob();
  if(handle){
    const current=await handle.getFile();
    if(current.size!==original.size||current.lastModified!==original.lastModified)throw Error('저장 중에 엑셀 파일이 바뀌었습니다. 최신 파일을 다시 선택해 주세요.');
    let stream;
    try{stream=await handle.createWritable({keepExistingData:false});await stream.write(blob);await stream.close();}
    catch(error){if(stream)try{await stream.abort();}catch{}throw error;}
  }else download(blob,workbookName);
  return {saved:Boolean(handle),added:Number(response.headers.get('X-Inquiry-Added')||0),name:workbookName};
}

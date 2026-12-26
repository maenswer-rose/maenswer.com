import {CmsError} from './cms-store.mjs';
import {mergeInquiryWorkbook} from './inquiry-xlsx.mjs';
import {inquiryTemplate} from '../content/inquiry-template.mjs';

export const inquiryWorkbookName='맨써컴퍼니_상담접수관리_양식.xlsx';
export const inquiryWorkbookType='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
export const maxManualWorkbookBytes=4_000_000;

export async function readWorkbookBody(req){
  if(String(req.headers['content-type']||'').split(';')[0]!=='application/octet-stream')throw new CmsError('상담 관리 엑셀(.xlsx) 파일을 선택해 주세요.',415);
  if(Number(req.headers['content-length'])>maxManualWorkbookBytes)throw new CmsError('4MB 이하의 상담 엑셀을 선택해 주세요.',413);
  if(req.body!==undefined){
    if(!Buffer.isBuffer(req.body))throw new CmsError('엑셀 파일 전송 형식을 확인해 주세요.',400);
    if(req.body.length>maxManualWorkbookBytes)throw new CmsError('4MB 이하의 상담 엑셀을 선택해 주세요.',413);
    return req.body;
  }
  const chunks=[];let size=0;
  for await(const chunk of req){const bytes=Buffer.from(chunk);size+=bytes.length;if(size>maxManualWorkbookBytes)throw new CmsError('4MB 이하의 상담 엑셀을 선택해 주세요.',413);chunks.push(bytes);}
  return Buffer.concat(chunks);
}

export function exportInquiryWorkbook(records,source){
  const bytes=source||Buffer.from(inquiryTemplate,'base64');
  if(!bytes.length||bytes[0]!==0x50||bytes[1]!==0x4b)throw new CmsError('올바른 상담 관리 엑셀(.xlsx) 파일을 선택해 주세요.',422);
  try{
    // No sync baseline is supplied: existing rows, handwritten staff/notes and
    // completion checks remain authoritative. Only missing receipt IDs append.
    const result=mergeInquiryWorkbook(bytes,records);
    if(result.bytes.length>maxManualWorkbookBytes)throw new CmsError('엑셀 파일이 커서 저장하지 못했습니다. 기존 파일은 유지됩니다.',413);
    return result;
  }catch(error){if(error instanceof CmsError)throw error;throw new CmsError('엑셀 파일을 읽지 못했습니다. 암호가 없는 상담 관리 양식인지 확인해 주세요.',422);}
}

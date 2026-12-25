export const services = ['비상주오피스','공유오피스','미팅룸·공간대관','AI마케팅 교육','창업·브랜딩 코칭','교육·협업 제안','플라워몰','기타 문의'];
export const contactTimes = ['시간 무관','평일 오전 09:00~12:00','평일 오후 12:00~15:00','평일 늦은 오후 15:00~18:00','직접 입력'];
export const contactWays = ['전화','카카오톡','이메일','방문 상담','상담 후 결정'];
export const statuses = ['신규','연락 예정','상담 진행','안내 완료','계약 완료','보류','취소'];
export const authorityStates = ['확인 완료','확인 중','미확인'];
export const permitNotice = '인허가가 필요한 업종은 비상주 주소로 사업자등록이 제한되거나 비상주오피스 이용계약이 거절될 수 있으므로, 계약 전에 관할기관에 확인해 주세요.';
export const consentVersion = '2026-12-26-v1';
export const serviceGroup = service => ({'비상주오피스':'virtual','공유오피스':'cowork','미팅룸·공간대관':'rental','AI마케팅 교육':'education','창업·브랜딩 코칭':'education','교육·협업 제안':'partnership','플라워몰':'flower'}[service]||'other');
export const detailFields = {
  virtual:[
    {key:'industry',label:'업종명',required:true,max:120,placeholder:'예: 전자상거래 소매업'},
    {key:'businessType',label:'사업자 형태',options:['개인','법인','미정']},
    {key:'registrationPurpose',label:'신청 목적',options:['신규등록','주소이전','미정']},
    {key:'startDate',label:'희망 시작일',type:'date'},
    {key:'period',label:'희망 이용 기간',max:120,placeholder:'예: 1년, 상담 후 결정'},
    {key:'permitRequired',label:'인허가 업종 여부',required:true,options:['해당','비해당','확인 필요']},
    {key:'authorityChecked',label:'관할기관 확인 여부',required:true,when:'permit',options:authorityStates},
    {key:'authorityName',label:'확인한 관할기관명',when:'authority',max:160,placeholder:'확인한 기관과 부서명'},
    {key:'authorityDate',label:'확인일자',when:'authority',type:'date'},
    {key:'authorityResult',label:'확인 결과 메모',when:'authority',type:'textarea',max:1500,placeholder:'등록 가능 여부와 기관에서 안내받은 조건을 적어주세요.'}
  ],
  cowork:[
    {key:'spaceType',label:'희망 공간',options:['자유석','고정석','독립실','미정']},
    {key:'people',label:'이용 인원',type:'number'},
    {key:'startDate',label:'희망 시작일',type:'date'},
    {key:'period',label:'희망 이용 기간',max:120}
  ],
  rental:[
    {key:'startDate',label:'희망 이용일',type:'date'},
    {key:'startTime',label:'이용 시작 시간',type:'time'},
    {key:'endTime',label:'이용 종료 시간',type:'time'},
    {key:'people',label:'이용 인원',type:'number'},
    {key:'purpose',label:'이용 목적',max:300},
    {key:'equipment',label:'필요한 장비',max:300,placeholder:'예: 모니터, 마이크'}
  ],
  education:[
    {key:'topic',label:'희망 교육 또는 코칭 주제',max:300},
    {key:'audience',label:'교육 대상',max:160},
    {key:'people',label:'참여 인원',type:'number'},
    {key:'startDate',label:'희망 일정',type:'date'},
    {key:'referenceUrl',label:'참고 링크',type:'url',max:600}
  ],
  partnership:[
    {key:'topic',label:'제안 주제',max:300},
    {key:'audience',label:'협업 대상',max:160},
    {key:'startDate',label:'희망 일정',type:'date'},
    {key:'referenceUrl',label:'참고 링크',type:'url',max:600}
  ],
  flower:[
    {key:'product',label:'희망 상품',max:200},
    {key:'startDate',label:'이용 또는 배송 예정일',type:'date'},
    {key:'region',label:'이용 또는 배송 지역',max:160},
    {key:'budget',label:'예산 범위',max:120}
  ],
  other:[]
};
export function fieldVisible(field,details){
  if(field.when==='permit')return ['해당','확인 필요'].includes(details.permitRequired);
  if(field.when==='authority')return ['해당','확인 필요'].includes(details.permitRequired)&&['확인 완료','확인 중'].includes(details.authorityChecked);
  return true;
}

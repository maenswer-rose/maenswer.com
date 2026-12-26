import {enhanceSeo} from './seo.mjs';

const esc=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const concerns=[
  '제주에서 사업자등록에 사용할 주소가 필요해요',
  '내 업종이 비상주오피스를 이용할 수 있는지 궁금해요',
  '사업장 우편물을 어떻게 관리하는지 알고 싶어요',
  '혼자 또는 팀과 함께 일할 업무 공간을 찾고 있어요',
  '회의·교육·모임에 맞는 대관 공간이 필요해요',
  '이용 기간과 인원에 맞는 조건을 상담하고 싶어요',
  'AI를 내 사업의 홍보와 콘텐츠에 활용하고 싶어요',
  '창업을 준비하며 무엇부터 할지 정리하고 싶어요',
  '내 사업의 강점과 브랜드 방향을 찾고 싶어요',
  '강의·교육이나 새로운 협업을 제안하고 싶어요'
];
const areas=[
  {title:'비상주오피스',text:'사업자등록용 주소, 우편물 관리, 이용 조건과 업종별 확인사항을 안내합니다.',icon:'<path d="M4 21V5l8-3 8 3v16M2 21h20M8 8h2m4 0h2M8 12h2m4 0h2M10 21v-5h4v5"/>'},
  {title:'공유오피스',text:'1인 업무부터 팀 이용까지, 인원과 기간에 맞는 업무 공간을 함께 살펴봅니다.',icon:'<path d="M3 11h18M5 11v10m14-10v10M7 8V4h10v4M9 15h6"/>'},
  {title:'미팅룸·공간대관',text:'회의·강의·촬영·모임의 목적, 날짜, 인원에 맞는 공간과 이용 방법을 안내합니다.',icon:'<rect x="3" y="4" width="18" height="15" rx="2"/><path d="M7 2v4m10-4v4M3 9h18M8 13h2m4 0h2M8 16h2"/>'},
  {title:'AI마케팅 교육',text:'AI 도구를 활용해 내 사업의 콘텐츠와 마케팅을 직접 실행하는 배움을 상담합니다.',icon:'<rect x="4" y="5" width="16" height="13" rx="2"/><path d="m8 10 2 2-2 2m5 0h3M8 22h8m-4-4v4"/>'},
  {title:'창업·브랜딩 코칭',text:'창업 준비와 운영 과정의 고민을 듣고, 고객·상품·브랜드의 방향을 함께 정리합니다.',icon:'<circle cx="12" cy="9" r="6"/><path d="M9 15v4h6v-4M10 22h4m-4-13 2 2 2-2"/>'},
  {title:'교육·협업 제안',text:'특강·기업 및 기관 교육·공동 프로젝트 등 제안 목적과 조건을 남겨주세요.',icon:'<path d="M3 4h14v11H9l-4 4v-4H3V4Zm14 4h4v11h-3l-3 3v-4"/><path d="M7 8h6m-6 3h4"/>'}
];

// Reuse the home form so privacy text, conditional fields and submission IDs
// cannot drift between the two entry points.
export function renderContactPage(home){
  const head=home.match(/<head\b[^>]*>[\s\S]*?<\/head>/i)?.[0];
  const header=home.match(/<header\b[^>]*class="site-header"[\s\S]*?<\/header>/)?.[0];
  const contact=home.match(/(<div class="contact-band">[\s\S]*?)\s*<\/main>/)?.[1];
  const footer=home.match(/<footer\b[\s\S]*?<\/footer>/)?.[0];
  const dock=home.match(/<!-- contact-dock:start -->[\s\S]*?<!-- contact-dock:end -->/)?.[0]||'';
  if(!head||!header||!contact||!footer)throw Error('The shared consultation form and site layout are required.');
  const pageHead=head.replace(/<title>[\s\S]*?<\/title>/,'<title>상담 문의 | 맨써컴퍼니</title>').replace('</head>','<link rel="stylesheet" href="/assets/consultation.css">\n</head>');
  const html=`<!doctype html><html lang="ko">${pageHead}<body class="consultation-page" data-customer-contacts="true">
  <a class="skip" href="#main">본문 바로가기</a>${header.replace('href="#main"','href="/"')}
  <main id="main">
    <section class="consult-hero container" aria-labelledby="consult-page-title">
      <p class="eyebrow">맨써컴퍼니 상담 문의</p>
      <h1 id="consult-page-title">공간과 배움,<br>사업의 다음 시작을 함께.</h1>
      <p class="consult-lead">제주에서 일할 공간부터 AI마케팅 교육과 창업까지.<br>지금 필요한 도움을 남겨주시면, 내용을 확인하고 안내드리겠습니다.</p>
      <div class="consult-hero-actions"><a class="button primary" href="#contact-form">상담 신청서 작성하기 <span aria-hidden="true">↗</span></a><a class="button secondary" href="tel:0647237000">전화로 문의하기</a></div>
      <div class="consult-hero-tags" aria-label="주요 상담 분야"><span>공간·비상주</span><span>AI마케팅 교육</span><span>창업·브랜딩</span></div>
    </section>
    <section class="consult-concerns" aria-labelledby="concerns-title"><div class="container">
      <div class="consult-section-title"><p class="eyebrow">이런 고민이 있으신가요?</p><h2 id="concerns-title">막연한 생각도 괜찮습니다.<br>지금 필요한 것부터 이야기해 주세요.</h2></div>
      <ul class="consult-concern-list">${concerns.map(text=>`<li><span aria-hidden="true">✓</span>${esc(text)}</li>`).join('')}</ul>
    </div></section>
    <section class="consult-areas container" aria-labelledby="areas-title">
      <div class="consult-section-title"><p class="eyebrow">맨써가 함께하는 분야</p><h2 id="areas-title">어떤 상담이 필요하신가요?</h2><p>분야를 선택하면 신청서의 문의 분야에 반영됩니다.</p></div>
      <div class="consult-area-grid">${areas.map(area=>`<a class="consult-area-card" href="#contact-form" data-inquiry="${esc(area.title)}"><span class="consult-area-icon"><svg viewBox="0 0 24 24" aria-hidden="true">${area.icon}</svg></span><h3>${esc(area.title)}</h3><p>${esc(area.text)}</p><span class="consult-area-link">이 분야 상담하기 <span aria-hidden="true">↗</span></span></a>`).join('')}</div>
      <p class="consult-area-note">플라워몰 및 그 밖의 문의도 아래 신청서에서 선택하실 수 있습니다.</p>
    </section>
    ${contact}
    <section class="consult-after container" aria-labelledby="consult-after-title"><div><p class="eyebrow">신청 후에는 이렇게 진행됩니다</p><h2 id="consult-after-title">내용을 확인하고<br>필요한 안내를 드립니다.</h2><p>연락 희망 시간은 예약 확정 시간이 아닙니다.<br>방문 상담은 미리 연락해 일정을 확인해 주세요.</p></div><ol><li><span>01</span><div><h3>상담 신청</h3><p>관심 분야와 문의 내용을 남겨주세요.</p></div></li><li><span>02</span><div><h3>내용 확인·연락</h3><p>남겨주신 연락처로 상담 내용을 확인합니다.</p></div></li><li><span>03</span><div><h3>맞춤 안내</h3><p>이용 조건과 진행 방법, 필요한 확인사항을 안내합니다.</p></div></li></ol></section>
  </main>${footer.replace('href="#main"','href="/"')}<script src="/assets/navigation.js"></script><script src="/assets/editor-link.js"></script>${dock}</body></html>`;
  return enhanceSeo(html,{pathname:'/contact/',description:'맨써컴퍼니의 비상주오피스·공유오피스·미팅룸·공간대관과 AI마케팅 교육·창업·브랜딩 상담을 신청하세요. 전화 064-723-7000, 업무폰 010-7163-1333.'});
}

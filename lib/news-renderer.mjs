import {enhanceSeo} from './seo.mjs';

export const newsPages = [
  {slug:'notices',title:'공지사항',description:'운영시간·휴무·서비스 변경 등 맨써컴퍼니의 새로운 운영 안내를 확인하세요.'},
  {slug:'faq',title:'자주 묻는 질문',description:'예약·주차·우편물·공간 이용 전 자주 묻는 질문을 모았습니다.'},
  {slug:'events',title:'교육·행사 안내',description:'맨써컴퍼니의 강의·특강·행사 모집과 마감 소식을 확인하세요.'}
];

const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

function faqContent(data){
  const references=[
    {label:'예약',slug:'jeju-coworking-first-day',question:'공유오피스를 처음 이용하려면 무엇을 알려드리면 되나요?',section:'step-1'},
    {label:'주차',slug:'jeju-airport-business-workspace-plan',question:'방문할 때 위치와 주차는 어떻게 확인하나요?',section:'step-2'},
    {label:'우편물',slug:'jeju-virtual-office-mail-workflow',question:'우편물 보관과 수령 방법은 어떻게 확인하나요?',section:'step-3'},
    {label:'공간 이용',slug:'jeju-coworking-first-day',question:'좌석·통화·음식 등 공간 이용 규칙은 어디서 확인하나요?',section:'step-3'}
  ];
  return `<section class="news-faq" aria-labelledby="faq-heading"><h2 id="faq-heading">이용 전에 확인해 주세요</h2><p class="news-note">기존에 발행한 이용 안내에서 모았습니다. 예약 시 현재 운영 조건을 확인해 주세요.</p>${references.map(ref=>{
    const post=data.posts.find(p=>p.slug===ref.slug&&p.status==='published');
    const section=post?.sections.find(s=>s.id===ref.section);
    if(!section?.paragraphs?.length)throw Error('FAQ source missing: '+ref.slug+'#'+ref.section);
    return `<details class="faq-item"><summary><span class="faq-category">${esc(ref.label)}</span><span>${esc(ref.question)}</span><span class="faq-icon" aria-hidden="true"></span></summary><div class="faq-answer">${section.paragraphs.map(p=>`<p>${esc(p)}</p>`).join('')}<a class="text-link" href="/blog/${ref.slug}/#${ref.section}">관련 이용 안내 자세히 보기</a></div></details>`;
  }).join('')}</section>`;
}

export function renderNewsPages(home,data){
  const header=home.match(/<header\b[\s\S]*?<\/header>/)?.[0].replaceAll('href="#main"','href="/"');
  const footer=home.match(/<footer\b[\s\S]*?<\/footer>/)?.[0].replaceAll('href="#main"','href="/"');
  if(!header||!footer)throw Error('Shared header or footer is missing.');
  return new Map(newsPages.map(page=>{
    const pathname=`/news/${page.slug}/`;
    const tabs=`<nav class="news-tabs" aria-label="소식·안내 하위 메뉴">${newsPages.map(p=>`<a href="/news/${p.slug}/"${p.slug===page.slug?' aria-current="page"':''}>${p.title}</a>`).join('')}</nav>`;
    const content=page.slug==='faq'?faqContent(data):`<section class="news-empty" aria-labelledby="empty-heading"><span class="news-empty-mark" aria-hidden="true">${page.slug==='notices'?'알림':'모집'}</span><h2 id="empty-heading">${page.slug==='notices'?'등록된 공지사항이 없습니다.':'등록된 교육·행사 안내가 없습니다.'}</h2><p>${page.slug==='notices'?'운영시간·휴무·서비스 변경 소식이 있으면 이곳에서 안내해 드리겠습니다.':'강의·특강·행사의 모집 일정과 마감 소식이 있으면 이곳에서 안내해 드리겠습니다.'}</p>${page.slug==='events'?'<p class="news-note">교육·강의·협업 문의는 상담으로 연결해 주세요.</p>':''}</section>`;
    const contactHref=page.slug==='events'?'/?inquiry='+encodeURIComponent('교육·협업 제안')+'#contact':'/#contact';
    const html=`<!doctype html>\n<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#fffaf4"><title>${page.title} | 소식·안내 | 맨써컴퍼니</title><link rel="stylesheet" href="/assets/site.css"><link rel="stylesheet" href="/assets/news.css"></head><body><a class="skip" href="#main">본문 바로가기</a>${header}<main id="main" class="news-main container"><nav class="news-breadcrumb" aria-label="현재 위치"><a href="/">홈</a><span aria-hidden="true">/</span><span>소식·안내</span><span aria-hidden="true">/</span><span aria-current="page">${page.title}</span></nav><div class="news-heading"><p class="eyebrow">소식·안내</p><h1>${page.title}</h1><p>${page.description}</p></div>${tabs}${content}<aside class="news-help" aria-label="이용 상담"><div><h2>궁금한 점이 있으신가요?</h2><p>필요한 이용 안내와 교육·협업 문의를 도와드립니다.</p></div><a class="button primary" href="${esc(contactHref)}">상담 문의하기</a></aside></main>${footer}<script src="/assets/navigation.js"></script></body></html>`;
    return [`news/${page.slug}/index.html`,enhanceSeo(html,{pathname,description:page.description})];
  }));
}

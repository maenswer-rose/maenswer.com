import {enhanceSeo} from './seo.mjs';
import serviceFaq from '../content/service-faq.json' with {type:'json'};

export const newsPages = [
  {slug:'notices',title:'공지사항',description:'운영시간·휴무·서비스 변경 등 맨써컴퍼니의 새로운 운영 안내를 확인하세요.'},
  {slug:'faq',title:'자주 묻는 질문',description:'공유오피스·비상주 서비스의 사업자등록, 비용, 계약, 우편 관리와 공간 이용 질문 20개를 중요도순으로 확인하세요.'},
  {slug:'events',title:'교육·행사 안내',description:'맨써컴퍼니의 강의·특강·행사 모집과 마감 소식을 확인하세요.'}
];

const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

function faqContent(data){
  const {items,sources,rankingBasis,reviewedAt}=serviceFaq;
  const labels={virtual:'비상주 서비스',coworking:'공유오피스'};
  if(items.length!==20||new Set(items.map(item=>item.id)).size!==20)throw Error('Twenty distinct service questions are required.');
  return `<section class="news-faq" aria-labelledby="faq-heading"><div class="faq-intro"><div><h2 id="faq-heading">중요한 질문부터 확인해 보세요</h2><p class="news-note">공유오피스 10개 · 비상주 서비스 10개</p></div><span class="faq-reviewed">자료 확인 ${esc(reviewedAt.replaceAll('-','.'))}</span></div><p class="news-note faq-ranking-note">${esc(rankingBasis)}</p><div class="faq-tools" id="faq-tools" hidden><div class="faq-filters" role="group" aria-label="서비스별 질문 선택"><button type="button" data-faq-filter="all" aria-pressed="true">전체 <span>20</span></button><button type="button" data-faq-filter="virtual" aria-pressed="false">비상주 서비스 <span>10</span></button><button type="button" data-faq-filter="coworking" aria-pressed="false">공유오피스 <span>10</span></button></div><label class="faq-search" for="faq-search"><span>질문 검색</span><input type="search" id="faq-search" placeholder="사업자등록, 비용, 주차 등" autocomplete="off" aria-controls="faq-items"></label><p class="faq-results" id="faq-results" role="status" aria-live="polite">20개 질문 · 중요도순</p></div><div id="faq-items">${items.map((item,index)=>{
    if(item.rank!==index+1||!labels[item.category]||!data.posts.some(p=>p.slug===item.guideSlug&&p.status==='published'))throw Error('Invalid ranked FAQ or guide: '+item.id);
    const references=item.sources.map(id=>{const source=sources[id];if(!source||!source.url.startsWith('https://'))throw Error('FAQ source missing: '+id);return `<li><a href="${esc(source.url)}" target="_blank" rel="noopener noreferrer">${esc(source.title)} ↗</a></li>`;}).join('');
    const searchText=[item.question,...item.answer,item.keywords].join(' ');
    const inquiry=item.category==='virtual'?'비상주오피스':'공유오피스';
    return `<details class="faq-item" id="faq-${esc(item.id)}" data-faq-category="${item.category}" data-faq-search="${esc(searchText)}"><summary><span class="faq-order" aria-label="중요도 ${item.rank}순위">${String(item.rank).padStart(2,'0')}</span><span class="faq-question"><span class="faq-category">${labels[item.category]}</span><span class="faq-title">${esc(item.question)}</span></span><span class="faq-icon" aria-hidden="true"></span></summary><div class="faq-answer">${item.answer.map(p=>`<p>${esc(p)}</p>`).join('')}<div class="faq-answer-actions"><a class="text-link" href="/blog/${item.guideSlug}/">관련 이용 안내 자세히 보기</a><a class="text-link" href="/?inquiry=${encodeURIComponent(inquiry)}#contact">${labels[item.category]} 상담</a></div><ul class="faq-sources" aria-label="답변 참고 자료">${references}</ul></div></details>`;
  }).join('')}</div><p class="faq-no-results" id="faq-no-results" hidden>조건에 맞는 질문이 없습니다. 다른 검색어를 입력하거나 전체 질문을 선택해 주세요.</p></section>`;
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
    let rendered=enhanceSeo(html,{pathname,description:page.description});
    if(page.slug==='faq'){
      const schema={'@context':'https://schema.org','@type':'FAQPage',inLanguage:'ko-KR',url:'https://maenswercom.vercel.app/news/faq/',mainEntity:serviceFaq.items.map(item=>({'@type':'Question',name:item.question,acceptedAnswer:{'@type':'Answer',text:item.answer.join('\n\n')}}))};
      rendered=rendered.replace('</head>',`<script type="application/ld+json" data-faq-schema>${JSON.stringify(schema).replaceAll('<','\\u003c')}</script></head>`).replace('</body>','<script src="/assets/faq.js"></script></body>');
    }
    return [`news/${page.slug}/index.html`,rendered];
  }));
}

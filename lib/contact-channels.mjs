// Official links verified against the existing Maenswer homepage on 2026-12-25.
export const contactChannels={
  phone:{label:'전화 상담',shortLabel:'전화',description:'064-723-7000',href:'tel:0647237000',icon:'/assets/icons/contact-phone.svg'},
  kakao:{label:'카카오톡 상담',shortLabel:'카카오톡',description:'맨써 카카오톡채널로 연결',href:'https://pf.kakao.com/_xaIexjxb',icon:'/assets/icons/contact-kakao.svg'},
  naver:{label:'네이버 톡톡',shortLabel:'네이버 톡톡',description:'네이버에서 편하게 문의',href:'https://talk.naver.com/ct/wc6adn?frm=pmd',icon:'/assets/icons/contact-naver.svg'}
};
export function contactLink(kind,{detail=false,compact=false}={}){
  const item=contactChannels[kind],external=kind!=='phone';
  return `<a class="contact-channel contact-channel--${kind}${compact?' contact-channel--compact':''}" href="${item.href.replaceAll('&','&amp;')}"${external?' target="_blank" rel="noopener noreferrer"':''} title="${item.label}" aria-label="${item.label}${external?' · 새 창':''}"><img class="contact-channel-icon" src="${item.icon}" width="40" height="40" alt="" aria-hidden="true"><span class="contact-channel-copy"><strong>${compact?item.shortLabel:item.label}</strong>${detail?`<small>${item.description}</small>`:''}</span></a>`;
}
export function contactLinks({detail=false,compact=false,phone=true}={}){return (phone?['phone','kakao','naver']:['kakao','naver']).map(kind=>contactLink(kind,{detail,compact})).join('');}
const dock=()=>`<!-- contact-dock:start --><aside class="contact-dock" aria-label="빠른 상담 채널"><span class="contact-dock-label">빠른 상담</span><div class="contact-dock-links">${contactLinks({compact:true})}</div></aside><!-- contact-dock:end -->`;
const footer=()=>`<!-- footer-contacts:start --><nav class="container footer-contact-links" aria-label="공식 상담 채널"><span>편한 채널로 문의해 주세요</span><div>${contactLinks({compact:true})}</div></nav><!-- footer-contacts:end -->`;
export function enhanceCustomerContacts(html){
  if(!html.includes('data-customer-contacts="true"'))html=html.replace(/<body\b/,'<body data-customer-contacts="true"');
  if(!html.includes('href="/assets/contact.css"'))html=html.replace('</head>','<link rel="stylesheet" href="/assets/contact.css"></head>');
  html=html.replace(/<!-- contact-dock:start -->[\s\S]*?<!-- contact-dock:end -->/g,'').replace(/<!-- footer-contacts:start -->[\s\S]*?<!-- footer-contacts:end -->/g,'');
  html=html.replace('</footer>',footer()+'</footer>');
  html=html.replace('</body>',dock()+'</body>');
  return html;
}
export function enhanceHomeContacts(html){
  const chats=`<!-- home-chats:start --><div class="home-chat-links" aria-label="메시지 상담 채널">${contactLinks({detail:true,phone:false})}</div><p class="home-chat-hint">이용 날짜·인원·문의 내용을 남겨주세요.</p><!-- home-chats:end -->`;
  if(html.includes('<!-- home-chats:start -->'))return html.replace(/<!-- home-chats:start -->[\s\S]*?<!-- home-chats:end -->/,chats);
  return html.replace('문의하실 분야를 선택하고 전화로 상담해 주세요.','문의하실 분야를 고른 뒤 전화나 메시지로 상담해 주세요.').replace('<a class="button primary" href="tel:0647237000">전화로 상담하기</a>','<a class="button primary" href="tel:0647237000">전화로 상담하기</a>'+chats);
}

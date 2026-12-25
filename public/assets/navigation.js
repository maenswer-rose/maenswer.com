(() => {
const menus=[{"label":"맨써소개","items":[["맨써컴퍼니 소개","/#about","공간과 배움, 사업을 잇는 맨써"],["대표 인사말","/#greeting","이해원 대표의 이야기"],["운영 브랜드","/#brands","맨써가 연결하는 네 가지 사업"],["오시는 길","/#visit","제주시 신대로 145"]]},{"label":"사업분야","items":[["비상주오피스","/#space-services","공간과 이용 상담","비상주오피스"],["공유오피스","/#space-services","나에게 맞는 업무 공간","공유오피스"],["미팅룸·공간대관","/#space-services","회의와 교육을 위한 공간","미팅룸·공간대관"],["플라워몰","/#flowers","온라인 꽃 주문·전국 꽃배달","플라워몰"]]},{"label":"대표스토리","items":[["이해원 대표 이야기","/#story","사람과 사업을 연결하는 경험"],["300만원의 시작","/#beginning","꽃집에서 시작한 창업 이야기"],["저서 소개","/#book","현장의 경험을 담은 책"]]},{"label":"교육·콘텐츠","items":[["AI마케팅 교육","/#education","내 사업에 맞는 콘텐츠와 실행","AI마케팅 교육"],["창업·브랜딩 코칭","/#coaching","방향과 차별점을 함께 정리하기","창업·브랜딩 코칭"],["교육·협업 문의","/#contact","강의와 협업 제안","교육·협업 제안"]]},{"label":"블로그","items":[["전체 글","/blog/","카테고리와 검색으로 찾아보기"],["공간·오피스","/blog/?category=space","제주에서 일하고 만나는 공간"],["AI마케팅·콘텐츠","/blog/?category=ai","작은 사업의 마케팅 실행"],["창업·브랜딩","/blog/?category=startup","내 사업의 방향과 차별점"],["사업가의 태도","/blog/?category=mindset","실행·꾸준함·재도전을 위한 생각과 습관"],["대표스토리","/blog/?category=story","현장에서 쌓은 창업의 기록"],["플라워 비즈니스","/blog/?category=flower","꽃과 고객을 연결하는 정보"]]},{"label":"소식·안내","items":[["공지사항","/news/notices/","운영시간·휴무·서비스 변경"],["자주 묻는 질문","/news/faq/","예약·주차·우편물·공간 이용"],["교육·행사 안내","/news/events/","강의·특강·행사 모집 및 마감"]]}];
    const header = document.getElementById('site-header');
    const nav = document.getElementById('main-nav');
    const mobileToggle = document.getElementById('mobile-toggle');
    const desktop = window.matchMedia('(min-width:981px)');
    const chevron = '<svg class="chevron" viewBox="0 0 12 12" aria-hidden="true"><path d="m2 4 4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>';
    nav.innerHTML = menus.map((menu,i)=>`<div class="nav-item"><button class="nav-trigger" type="button" aria-expanded="false" aria-controls="submenu-${i}">${menu.label}${chevron}</button><div class="dropdown" id="submenu-${i}" hidden><p class="dropdown-heading">${menu.label}</p>${menu.items.map(item=>`<a href="${item[1]}"${item[3]?` data-inquiry="${item[3]}"`:''}${item[4]?` data-blog-filter="${item[4]}"`:''}>${item[0]}<small>${item[2]}</small></a>`).join('')}</div></div>`).join('')+'<div class="nav-actions"><a class="nav-contact" href="/#contact">상담 문의</a><a class="nav-admin" href="/admin/" data-admin-entry><svg viewBox="0 0 16 16" aria-hidden="true"><rect x="3" y="7" width="10" height="7" rx="1.5"/><path d="M5 7V5a3 3 0 0 1 6 0v2"/></svg><span data-admin-label>관리자 로그인</span></a></div>';
    const groups = [...nav.querySelectorAll('.nav-item')];
    function closeGroup(group) { group.querySelector('.nav-trigger').setAttribute('aria-expanded','false'); group.querySelector('.dropdown').hidden=true; }
    function closeAll() { groups.forEach(closeGroup); }
    function openGroup(group) { groups.forEach(other=>{if(other!==group)closeGroup(other);}); group.querySelector('.nav-trigger').setAttribute('aria-expanded','true'); group.querySelector('.dropdown').hidden=false; }
    function closeMobile(returnFocus=false) { header.dataset.mobileOpen='false'; mobileToggle.setAttribute('aria-expanded','false'); mobileToggle.setAttribute('aria-label','전체 메뉴 열기'); document.body.classList.remove('mobile-menu-open'); closeAll(); if(returnFocus)mobileToggle.focus(); }
    groups.forEach(group=>{
      const trigger=group.querySelector('.nav-trigger');
      group.addEventListener('pointerenter',event=>{if(desktop.matches&&event.pointerType==='mouse')openGroup(group);});
      group.addEventListener('pointerleave',event=>{if(desktop.matches&&event.pointerType==='mouse')closeGroup(group);});
      group.addEventListener('focusin',()=>{if(desktop.matches)openGroup(group);});
      group.addEventListener('focusout',()=>{queueMicrotask(()=>{if(!group.contains(document.activeElement))closeGroup(group);});});
      trigger.addEventListener('click',()=>{if(trigger.getAttribute('aria-expanded')==='true')closeGroup(group);else openGroup(group);});
      trigger.addEventListener('keydown',event=>{if(event.key==='ArrowDown'){event.preventDefault();openGroup(group);group.querySelector('.dropdown a').focus();}});
    });
    mobileToggle.addEventListener('click',()=>{const open=header.dataset.mobileOpen==='true';if(open){closeMobile();}else{header.dataset.mobileOpen='true';mobileToggle.setAttribute('aria-expanded','true');mobileToggle.setAttribute('aria-label','전체 메뉴 닫기');document.body.classList.add('mobile-menu-open');}});
    document.addEventListener('pointerdown',event=>{if(!header.contains(event.target)){closeAll();if(!desktop.matches)closeMobile();}});
    document.addEventListener('keydown',event=>{if(event.key!=='Escape')return;const active=groups.find(g=>g.querySelector('.nav-trigger').getAttribute('aria-expanded')==='true');if(active){closeAll();active.querySelector('.nav-trigger').focus();closeAll();}else if(header.dataset.mobileOpen==='true'){closeMobile(true);}});
    desktop.addEventListener('change',()=>closeMobile());

nav.addEventListener('click',event=>{if(!event.target.closest('a'))return;closeAll();if(!desktop.matches)closeMobile();});
const inquiry=document.getElementById('inquiry-type');
if(inquiry){const value=new URLSearchParams(location.search).get('inquiry');if(value&&[...inquiry.options].some(option=>option.value===value))inquiry.value=value;}
document.addEventListener('click',event=>{const link=event.target.closest('[data-inquiry]');if(link&&inquiry)inquiry.value=link.dataset.inquiry;});
const currentPath=location.pathname.replace(/\/$/,'');
const activeLabel=currentPath.startsWith('/blog')?'블로그':currentPath.startsWith('/news/')?'소식·안내':null;
const activeIndex=menus.findIndex(menu=>menu.label===activeLabel);
if(activeIndex>=0){const group=groups[activeIndex];group.querySelector('.nav-trigger').classList.add('is-active');for(const link of group.querySelectorAll('.dropdown a')){const target=new URL(link.href);if(target.pathname.replace(/\/$/,'')===currentPath&&target.search===location.search)link.setAttribute('aria-current','page');}}
})();

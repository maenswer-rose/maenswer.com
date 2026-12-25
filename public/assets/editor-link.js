(() => {
  const blog=location.pathname.match(/^\/blog\/([a-z0-9-]+)\/?$/);
  const news=location.pathname.match(/^\/news\/(notices|faq|events)(?:\/([a-z0-9-]+))?\/?$/);
  const question=location.hash.match(/^#faq-([a-z0-9-]+)$/);
  const newsId=news&&(news[2]||(news[1]==='faq'&&question?question[1]:null));
  const editorUrl=blog?'/admin/?post='+encodeURIComponent(blog[1]):news?'/admin/news/?'+(newsId?'post='+encodeURIComponent(newsId):'board='+news[1]):'/admin/';
  const footer=document.querySelector('footer .footer-copy')||document.querySelector('footer');
  if(footer&&!footer.querySelector('[data-admin-link]')){
    const link=document.createElement('a');
    link.href=editorUrl;link.textContent='관리자 로그인';link.className='footer-admin';
    link.dataset.adminLink='true';link.dataset.adminEntry='true';footer.append(link);
  }
  for(const link of document.querySelectorAll('[data-admin-entry]'))link.href=editorUrl;
  fetch('/api/cms?action=status',{credentials:'same-origin',cache:'no-store'}).then(r=>r.ok?r.json():null).then(status=>{
    if(!status?.authenticated)return;
    for(const entry of document.querySelectorAll('[data-admin-entry]')){
      const label=entry.querySelector('[data-admin-label]')||entry;
      label.textContent='관리자 메뉴';
    }
    const bar=document.createElement('nav');
    bar.className='owner-tools';bar.dataset.adminEditBar='true';bar.setAttribute('aria-label','관리자 빠른 수정');
    const link=document.createElement('a');link.href=editorUrl;
    link.textContent=blog?'이 글 바로 수정':news?(newsId?'이 안내 바로 수정':'소식·안내 관리'):'블로그 글 관리';
    bar.append(link);
    const other=document.createElement('a');
    other.href=blog?'/admin/':news?'/admin/':'/admin/news/';
    other.textContent=blog?'전체 글 관리':news?'블로그 글 관리':'소식·안내 관리';
    bar.append(other);const inquiries=document.createElement('a');inquiries.href='/admin/inquiries/';inquiries.textContent='상담 접수 관리';bar.append(inquiries);document.body.append(bar);
  }).catch(()=>{});
})();

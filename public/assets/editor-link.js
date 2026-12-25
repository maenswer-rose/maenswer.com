(() => {
  fetch('/api/cms?action=status',{credentials:'same-origin',cache:'no-store'}).then(r=>r.ok?r.json():null).then(status=>{
    const footer=document.querySelector('footer');
    if(footer&&!footer.querySelector('[data-admin-link]')){const link=document.createElement('a');link.href='/admin/';link.textContent='글 관리';link.dataset.adminLink='true';link.style.cssText='display:inline-block;margin:12px 20px;color:inherit;font-size:14px';footer.append(link);}
    if(!status?.authenticated)return;
    const blog=location.pathname.match(/^\/blog\/([a-z0-9-]+)\/?$/),news=location.pathname.match(/^\/news\/(notices|faq|events)(?:\/([a-z0-9-]+))?\/?$/);
    if(!blog&&!news)return;
    const bar=document.createElement('div');bar.dataset.adminEditBar='true';bar.style.cssText='position:fixed;bottom:20px;right:20px;z-index:99;display:flex;gap:10px;background:#566247;color:white;padding:12px 18px;border-radius:9px;box-shadow:0 6px 24px #0002;font:600 16px sans-serif';
    const link=document.createElement('a');
    if(blog){link.href='/admin/?post='+encodeURIComponent(blog[1]);link.textContent='이 글 바로 수정';}
    else{const question=location.hash.match(/^#faq-([a-z0-9-]+)$/),id=news[2]||(news[1]==='faq'&&question?question[1]:null);link.href='/admin/news/?'+(id?'post='+encodeURIComponent(id):'board='+news[1]);link.textContent=id?'이 안내 바로 수정':'소식·안내 관리';}
    link.style.cssText='color:white;text-decoration:none';bar.append(link);document.body.append(bar);
  }).catch(()=>{});
})();

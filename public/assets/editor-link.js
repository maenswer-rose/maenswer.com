(() => {
  fetch('/api/cms?action=status',{credentials:'same-origin',cache:'no-store'}).then(r=>r.ok?r.json():null).then(status=>{
    const footer=document.querySelector('footer');
    if(footer&&!footer.querySelector('[data-admin-link]')){const link=document.createElement('a');link.href='/admin/';link.textContent='글 관리';link.dataset.adminLink='true';link.style.cssText='display:inline-block;margin:12px 20px;color:inherit;font-size:14px';footer.append(link);}
    if(!status?.authenticated)return;
    const match=location.pathname.match(/^\/blog\/([a-z0-9-]+)\/?$/);if(!match)return;
    const bar=document.createElement('div');bar.style.cssText='position:fixed;bottom:20px;right:20px;z-index:99;display:flex;gap:10px;background:#566247;color:white;padding:12px 18px;border-radius:9px;box-shadow:0 6px 24px #0002;font:600 16px sans-serif';
    const link=document.createElement('a');link.href='/admin/?post='+encodeURIComponent(match[1]);link.textContent='이 글 바로 수정';link.style.cssText='color:white;text-decoration:none';bar.append(link);document.body.append(bar);
  }).catch(()=>{});
})();

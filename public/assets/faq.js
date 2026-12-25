(() => {
  const tools=document.getElementById('faq-tools');
  const search=document.getElementById('faq-search');
  if(!tools||!search)return;
  const items=[...document.querySelectorAll('[data-faq-category]')];
  const filters=[...tools.querySelectorAll('[data-faq-filter]')];
  const result=document.getElementById('faq-results');
  const empty=document.getElementById('faq-no-results');
  const normalize=value=>value.normalize('NFKC').toLocaleLowerCase('ko-KR').replace(/\s+/gu,'');
  const searchable=new Map(items.map(item=>[item,normalize(item.dataset.faqSearch||'')]));
  let category='all';
  function update(){
    const term=normalize(search.value);
    let count=0;
    for(const item of items){
      const visible=(category==='all'||item.dataset.faqCategory===category)&&searchable.get(item).includes(term);
      item.hidden=!visible;
      if(visible)count++;
    }
    for(const button of filters)button.setAttribute('aria-pressed',String(button.dataset.faqFilter===category));
    result.textContent=`${count}개 질문 · 중요도순`;
    empty.hidden=count!==0;
  }
  for(const button of filters)button.addEventListener('click',()=>{category=button.dataset.faqFilter;update();});
  search.addEventListener('input',update);
  function revealHash(){
    const item=items.find(item=>'#'+item.id===location.hash);
    if(!item)return;
    category='all';search.value='';update();item.open=true;item.scrollIntoView({block:'start'});
  }
  tools.hidden=false;
  update();revealHash();
  window.addEventListener('hashchange',revealHash);
})();

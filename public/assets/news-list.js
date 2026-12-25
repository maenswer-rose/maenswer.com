(() => {
  const root=document.querySelector('[data-news-list]');if(!root)return;
  const tools=root.querySelector('.news-list-tools'),search=root.querySelector('input'),buttons=[...root.querySelectorAll('[data-news-filter]')],items=[...root.querySelectorAll('[data-news-category]')];
  let category='all';
  const normalize=value=>value.normalize('NFKC').toLocaleLowerCase('ko-KR').replace(/\s+/gu,'');
  function update(){let count=0;const term=normalize(search.value);for(const item of items){item.hidden=!((category==='all'||item.dataset.newsCategory===category)&&normalize(item.dataset.newsSearch).includes(term));if(!item.hidden)count++;}for(const button of buttons)button.setAttribute('aria-pressed',String(button.dataset.newsFilter===category));root.querySelector('[data-news-count]').textContent=`${count}개의 글${root.dataset.newsOrder}`;root.querySelector('[data-news-empty]').hidden=count!==0;}
  for(const button of buttons)button.addEventListener('click',()=>{category=button.dataset.newsFilter;update();});
  search.addEventListener('input',update);tools.hidden=false;update();
})();

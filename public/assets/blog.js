(() => {
  const data = window.MAENSWER_BLOG;
  const sidebar = document.querySelector('.blog-sidebar');
  const sidebarToggle = document.querySelector('.blog-sidebar-toggle');
  sidebarToggle?.addEventListener('click', () => {
    const open = sidebarToggle.getAttribute('aria-expanded') === 'true';
    sidebarToggle.setAttribute('aria-expanded', String(!open));
    sidebar.dataset.open = String(!open);
  });
  document.querySelectorAll('.category-toggle').forEach(button => {
    button.addEventListener('click', () => {
      const open = button.getAttribute('aria-expanded') === 'true';
      button.setAttribute('aria-expanded', String(!open));
      const category = data.categories.find(item => item.id === button.dataset.categoryToggle);
      button.setAttribute('aria-label', `${category.label} 하위 주제 ${open ? '펼치기' : '접기'}`);
      document.getElementById(button.getAttribute('aria-controls')).hidden = open;
    });
  });
  if (document.body.dataset.blogPage === 'list') {
    const params = new URLSearchParams(location.search);
    const category = data.categories.some(c => c.id === params.get('category')) ? params.get('category') : 'all';
    const categoryData = data.categories.find(c => c.id === category);
    const topic = categoryData?.topics.some(t => t.id === params.get('topic')) ? params.get('topic') : '';
    const topicData = categoryData?.topics.find(t => t.id === topic);
    const label = topicData?.label || categoryData?.label || '전체 글';
    document.getElementById('list-heading').textContent = label;
    document.getElementById('mobile-category-label').textContent = label;
    document.getElementById('search-category').value = category;
    document.getElementById('search-topic').value = topic;
    document.getElementById('search-topic').disabled = !topic;
    document.querySelectorAll('[data-category-link]').forEach(link => {
      const current = link.dataset.categoryLink === category && !topic;
      link.classList.toggle('is-current', current);
      if (current) link.setAttribute('aria-current', 'page');
    });
    document.querySelectorAll('[data-subcategory-link]').forEach(link => {
      const current = link.dataset.subcategoryLink === topic;
      link.classList.toggle('is-current', current);
      if (current) link.setAttribute('aria-current', 'page');
    });
    document.querySelectorAll('.category-toggle').forEach(button => {
      const open = button.dataset.categoryToggle === category || (category === 'all' && button.dataset.categoryToggle === 'space');
      button.setAttribute('aria-expanded', String(open));
      const item = data.categories.find(item => item.id === button.dataset.categoryToggle);
      button.setAttribute('aria-label', `${item.label} 하위 주제 ${open ? '접기' : '펼치기'}`);
      document.getElementById(button.getAttribute('aria-controls')).hidden = !open;
    });
    const search = document.getElementById('blog-search');
    const reset = document.getElementById('search-reset');
    const cards = [...document.querySelectorAll('.post-card')];
    const titleList = document.getElementById('published-list');
    const titleRows = [...document.querySelectorAll('.published-title-row')];
    const listBody = document.getElementById('published-list-body');
    const listToggle = document.getElementById('published-list-toggle');
    const listSize = document.getElementById('published-list-size');
    const listPages = document.getElementById('published-list-pages');
    const allowedSizes = [5, 10, 15, 20, 30];
    let size = allowedSizes.includes(Number(params.get('rows'))) ? Number(params.get('rows')) : 10;
    let page = Number.isSafeInteger(Number(params.get('page'))) && Number(params.get('page')) > 0 ? Number(params.get('page')) : 1;
    let listOpen = params.get('list') !== 'closed';
    let filteredCards = [];
    search.value = params.get('q') || '';
    const normalized = text => text.normalize('NFKC').toLocaleLowerCase('ko-KR').replace(/\s+/g, ' ').trim();
    function syncCategoryLinks() {
      document.querySelectorAll('[data-category-link], [data-subcategory-link]').forEach(link => {
        const next = new URL(link.href, location.href);
        if (size === 10) next.searchParams.delete('rows');
        else next.searchParams.set('rows', String(size));
        if (listOpen) next.searchParams.delete('list');
        else next.searchParams.set('list', 'closed');
        next.searchParams.delete('page');
        link.href = next.pathname + next.search;
      });
    }
    function syncUrl() {
      const next = new URL(location.href);
      if (search.value.trim()) next.searchParams.set('q', search.value.trim());
      else next.searchParams.delete('q');
      if (size === 10) next.searchParams.delete('rows');
      else next.searchParams.set('rows', String(size));
      if (page === 1) next.searchParams.delete('page');
      else next.searchParams.set('page', String(page));
      if (listOpen) next.searchParams.delete('list');
      else next.searchParams.set('list', 'closed');
      history.replaceState(null, '', next.pathname + next.search + next.hash);
      syncCategoryLinks();
    }
    function renderTitleList() {
      const total = filteredCards.length;
      const totalPages = Math.max(1, Math.ceil(total / size));
      page = Math.min(page, totalPages);
      const start = (page - 1) * size;
      const visible = new Set(filteredCards.slice(start, start + size).map(card => card.dataset.slug));
      titleRows.forEach(row => { row.hidden = !visible.has(row.dataset.slug); });
      titleList.hidden = total === 0;
      document.getElementById('thumbnail-list-heading').hidden = total === 0;
      document.getElementById('published-list-label').textContent = label;
      document.getElementById('published-list-total').textContent = `${total}개의 글`;
      document.getElementById('published-list-range').textContent = total ? `${start + 1}–${Math.min(start + size, total)} / ${total}편` : '0편';
      listBody.hidden = !listOpen;
      listToggle.setAttribute('aria-expanded', String(listOpen));
      document.getElementById('published-list-toggle-label').textContent = listOpen ? '목록닫기' : '목록열기';
      listSize.value = String(size);
      listPages.replaceChildren();
      function addPage(text, target, labelText) {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = text;
        button.dataset.listPage = String(target);
        button.setAttribute('aria-label', labelText || `제목 목록 ${target}페이지`);
        button.disabled = target < 1 || target > totalPages;
        if (target === page) button.setAttribute('aria-current', 'page');
        listPages.append(button);
      }
      if (totalPages > 1) {
        addPage('이전', page - 1, '제목 목록 이전 페이지');
        const pages = Array.from({length:totalPages}, (_, i) => i + 1).filter(n => n === 1 || n === totalPages || Math.abs(n - page) <= 1);
        pages.forEach((n, i) => {
          if (i && n - pages[i - 1] > 1) {
            const gap = document.createElement('span');
            gap.textContent = '…';
            gap.setAttribute('aria-hidden', 'true');
            listPages.append(gap);
          }
          addPage(String(n), n);
        });
        addPage('다음', page + 1, '제목 목록 다음 페이지');
      }
      listPages.hidden = totalPages <= 1;
    }
    function updateSearch(updateUrl, resetPage = true) {
      if (resetPage) page = 1;
      const q = normalized(search.value);
      filteredCards = cards.filter(card => {
        const show = (category === 'all' || card.dataset.category === category) && (!topic || card.dataset.topic === topic) && (!q || normalized(card.dataset.search).includes(q));
        card.hidden = !show;
        return show;
      });
      document.getElementById('result-count').textContent = `${label} · 발행 ${filteredCards.length}편`;
      const empty = document.getElementById('empty-results');
      empty.hidden = filteredCards.length > 0;
      empty.querySelector('h3').textContent = q ? '검색한 발행 글이 없습니다.' : '아직 발행된 글이 없습니다.';
      empty.querySelector('p').textContent = q ? '다른 검색어를 입력하거나 전체 글을 살펴보세요.' : '다른 주제의 글을 먼저 살펴보세요.';
      reset.hidden = !search.value.trim();
      renderTitleList();
      if (updateUrl) syncUrl();
      else syncCategoryLinks();
    }
    listToggle.addEventListener('click', () => { listOpen = !listOpen; renderTitleList(); syncUrl(); });
    listSize.addEventListener('change', () => { size = Number(listSize.value); page = 1; renderTitleList(); syncUrl(); });
    listPages.addEventListener('click', event => {
      const button = event.target.closest('button[data-list-page]');
      if (!button || button.disabled || Number(button.dataset.listPage) === page) return;
      page = Number(button.dataset.listPage);
      renderTitleList();
      syncUrl();
      listPages.querySelector(`[data-list-page="${page}"]`)?.focus({preventScroll:true});
      titleList.scrollIntoView({block:'start', behavior:matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'});
    });
    search.addEventListener('input', () => updateSearch(true));
    reset.addEventListener('click', () => { search.value = ''; updateSearch(true); search.focus(); });
    document.getElementById('post-search-form').addEventListener('submit', event => { event.preventDefault(); updateSearch(true); });
    updateSearch(false, false);
  }
  const tocLinks = [...document.querySelectorAll('.toc-link')];
  if (tocLinks.length) {
    function setActive(id) {
      tocLinks.forEach(link => {
        const current = link.hash === '#' + id;
        link.classList.toggle('is-current', current);
        if (current) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      });
    }
    setActive(location.hash.slice(1) || tocLinks[0].hash.slice(1));
    tocLinks.forEach(link => link.addEventListener('click', () => {
      setActive(link.hash.slice(1));
      if (matchMedia('(max-width:800px)').matches) {
        sidebar.dataset.open = 'false';
        sidebarToggle.setAttribute('aria-expanded', 'false');
      }
    }));
    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver(entries => {
        const visible = entries.filter(entry => entry.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible.length) setActive(visible[0].target.id);
      }, {rootMargin:'-112px 0px -55% 0px',threshold:0});
      document.querySelectorAll('.article-body > section[id]').forEach(section => observer.observe(section));
    }
  }
})();

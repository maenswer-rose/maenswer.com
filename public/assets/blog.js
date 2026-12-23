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
    search.value = params.get('q') || '';
    const normalized = text => text.normalize('NFKC').toLocaleLowerCase('ko-KR').replace(/\s+/g, ' ').trim();
    function updateSearch(updateUrl) {
      const q = normalized(search.value);
      let visible = 0;
      cards.forEach(card => {
        const show = (category === 'all' || card.dataset.category === category) && (!topic || card.dataset.topic === topic) && (!q || normalized(card.dataset.search).includes(q));
        card.hidden = !show;
        if (show) visible++;
      });
      document.getElementById('result-count').textContent = `${label} ${visible}편`;
      document.getElementById('empty-results').hidden = visible > 0;
      reset.hidden = !search.value.trim();
      if (updateUrl) {
        const next = new URL(location.href);
        if (search.value.trim()) next.searchParams.set('q', search.value.trim());
        else next.searchParams.delete('q');
        history.replaceState(null, '', next.pathname + next.search + next.hash);
      }
    }
    search.addEventListener('input', () => updateSearch(true));
    reset.addEventListener('click', () => { search.value = ''; updateSearch(true); search.focus(); });
    document.getElementById('post-search-form').addEventListener('submit', event => { event.preventDefault(); updateSearch(true); });
    updateSearch(false);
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

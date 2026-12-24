(() => {
  const data = window.MAENSWER_BLOG;
  const grid = document.getElementById('blog-grid');
  const byCategory = new Map(data.categories.map(category => [category.id, category]));
  const escape = value => String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  function showCategory(categoryId) {
    document.querySelectorAll('[data-filter]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.filter === categoryId)));
    const posts = data.posts.filter(post => categoryId === 'all' || post.category === categoryId);
    const label = categoryId === 'all' ? '전체' : byCategory.get(categoryId).label;
    document.getElementById('blog-count').textContent = `${label} ${posts.length}편 · 최근 ${Math.min(posts.length,6)}편 보기`;
    grid.innerHTML = posts.slice(0,6).map(post => {
      const category = byCategory.get(post.category);
      const image = post.thumbnail || post.images?.find(item => item.placement === 'hero');
      const media = image ? `<img src="${escape(image.src)}" width="${image.width}" height="${image.height}" alt="${escape(image.alt)}" loading="lazy" decoding="async">` : `<svg viewBox="${escape(category.crop)}" aria-hidden="true"><image href="/assets/maenswer-reference.webp" width="1024" height="1536"/></svg>`;
      const visual = post.thumbnail ? `<figure class="blog-thumb"><a href="/blog/${encodeURIComponent(post.slug)}/" aria-label="${escape(post.title)} 읽기">${media}</a><figcaption><span>${escape(post.thumbnail.sourceLabel)}</span><a href="${escape(post.thumbnail.sourcePage)}" target="_blank" rel="noopener noreferrer">사진 출처</a></figcaption></figure>` : media;
      return `<article class="blog-card">${visual}<div class="blog-card-content"><div class="blog-meta"><span>${escape(category.label)}</span><span>${post.status==='published'?'이용 안내':'작성 초안'}</span></div><h3>${escape(post.title)}</h3><a class="text-link" href="/blog/${encodeURIComponent(post.slug)}/" aria-label="${escape(post.title)} 읽기">글 읽기</a></div></article>`;
    }).join('');
  }
  document.querySelectorAll('[data-filter]').forEach(button => button.addEventListener('click', () => showCategory(button.dataset.filter)));
  showCategory('all');
})();

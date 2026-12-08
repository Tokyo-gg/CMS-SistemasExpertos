import {
  api,
  $,
  payload,
  items,
  idOf,
  escapeHTML as e,
  safeImageURL,
  postCoverUrl,
  defaultCoverUrl,
  avatarMarkup,
  attachAvatarFallbacks,
  bindImagePicker,
  renderMarkdown,
  monogram,
  date,
  readingStats,
  loading,
  empty,
  failure,
  submit,
  notice,
  query,
  pager,
  statusBadge,
  confirmAction
} from './apiClient.js';
import { requireUser, ready } from './auth.js';

function postHref(p, privateView) {
  return privateView
    ? 'editor.html?id=' + encodeURIComponent(idOf(p))
    : 'post.html?slug=' + encodeURIComponent(p.slug);
}

function attachCoverFallbacks(root) {
  root.querySelectorAll('img[data-fallback]').forEach(img => {
    img.addEventListener('error', () => {
      const fb = img.dataset.fallback;
      if (fb && !img.dataset.fallbackApplied && img.getAttribute('src') !== fb) {
        img.dataset.fallbackApplied = '1';
        img.src = fb;
        return;
      }
      img.closest('.post-entry__media, .featured-story__media')?.remove();
    });
  });
}

function renderEngagement(p) {
  const parts = [];
  if (p.readingMinutes) {
    parts.push('<span class="post-stat tabular-nums">' + e(p.readingMinutes) + ' min</span>');
  }
  if (typeof p.viewsCount === 'number' && p.viewsCount > 0) {
    parts.push(
      '<span class="post-stat tabular-nums" aria-label="' + e(p.viewsCount) + ' lecturas">' +
      '<i class="bi bi-eye" aria-hidden="true"></i>' + e(p.viewsCount) + '</span>'
    );
  }
  if (typeof p.likesCount === 'number') {
    parts.push(
      '<span class="post-stat tabular-nums" aria-label="' + e(p.likesCount) + ' me gusta">' +
      '<i class="bi bi-heart" aria-hidden="true"></i>' + e(p.likesCount) + '</span>'
    );
  }
  if (typeof p.commentsCount === 'number') {
    parts.push(
      '<span class="post-stat tabular-nums" aria-label="' + e(p.commentsCount) + ' comentarios">' +
      '<i class="bi bi-chat" aria-hidden="true"></i>' + e(p.commentsCount) + '</span>'
    );
  }
  return parts.length ? '<div class="post-entry__stats">' + parts.join('') + '</div>' : '';
}

export function cards(list, el, options = {}) {
  const privateView = typeof options === 'boolean' ? options : Boolean(options.privateView);
  const singleColumn = typeof options === 'object' ? Boolean(options.singleColumn) : false;

  if (!list.length) {
    empty(el, privateView
      ? 'Aún no tienes publicaciones. Empieza escribiendo tu primer borrador.'
      : 'No encontramos publicaciones con esos criterios.');
    return;
  }

  const colClass = singleColumn ? 'col-12 post-grid-item' : 'col-12 col-md-6 col-lg-4 post-grid-item';

  el.innerHTML =
    '<div class="row g-4">' +
    list.map(p => {
      const href = postHref(p, privateView);
      const img = postCoverUrl(p);
      const fallback = defaultCoverUrl(p);
      const authorName = p.authorId?.name || 'Autor';
      return (
        '<div class="' + colClass + '">' +
        '<article class="post-entry">' +
        (img
          ? '<a class="post-entry__media" href="' + href + '" aria-label="Leer ' + e(p.title || 'Sin título') + '">' +
            '<img src="' + e(img) + '" data-fallback="' + e(fallback) + '" alt="" loading="lazy">' +
            '</a>'
          : '') +
        '<div class="post-entry__cat">' + e(p.categoryId?.name || 'Publicación') + '</div>' +
        '<h2 class="post-entry__titulo"><a href="' + href + '">' + e(p.title || 'Sin título') + '</a></h2>' +
        (p.excerpt ? '<p class="post-entry__extracto">' + e(p.excerpt) + '</p>' : '') +
        '<div class="post-entry__meta">' +
        (privateView
          ? statusBadge(p.status) + '<span>' + e(date(p.updatedAt)) + '</span>'
          : '<div class="post-entry__byline">' + avatarMarkup(p.authorId || authorName, 'xs') + '<span class="post-entry__autor">' + e(authorName) + '</span><span aria-hidden="true">·</span><time>' + e(date(p.publishedAt)) + '</time></div>' + renderEngagement(p)) +
        '</div>' +
        '</article>' +
        '</div>'
      );
    }).join('') +
    '</div>';

  attachCoverFallbacks(el);
  attachAvatarFallbacks(el);
}

export function renderFeatured(p, el, sort, options = {}) {
  if (!p) {
    el.hidden = true;
    el.replaceChildren();
    return;
  }

  const href = postHref(p, false);
  const img = postCoverUrl(p);
  const fallback = defaultCoverUrl(p);
  const authorName = p.authorId?.name || 'Autor';
  const badgeText = sort === 'popular'
    ? 'Más gustado'
    : sort === 'discussed'
      ? 'Más comentado'
      : sort === 'views'
        ? 'Más leído'
        : sort === 'pinned'
          ? 'Destacado'
          : 'En portada';
  const stacked = Boolean(options.stacked);
  const mediaCol = stacked ? 'col-12' : 'col-12 col-lg-7';
  const bodyCol = stacked ? 'col-12' : 'col-12 col-lg-5';

  el.innerHTML =
    '<article class="featured-story' + (stacked ? ' featured-story--apilada' : '') + '">' +
    '<div class="row g-0 align-items-stretch">' +
    '<div class="' + mediaCol + '">' +
    '<a class="featured-story__media" href="' + href + '" aria-label="Leer ' + e(p.title || 'Sin título') + '">' +
    '<img src="' + e(img) + '" data-fallback="' + e(fallback) + '" alt="">' +
    '</a>' +
    '</div>' +
    '<div class="' + bodyCol + '">' +
    '<div class="featured-story__body">' +
    '<div class="featured-story__kicker">' +
    '<span class="featured-badge">' + e(badgeText) + '</span>' +
    '<span class="post-entry__cat mb-0">' + e(p.categoryId?.name || 'Publicación') + '</span>' +
    '</div>' +
    '<h2 class="featured-story__titulo"><a href="' + href + '">' + e(p.title || 'Sin título') + '</a></h2>' +
    (p.excerpt ? '<p class="featured-story__extracto">' + e(p.excerpt) + '</p>' : '') +
    (p.blogId?.slug
      ? '<a class="featured-story__blog" href="blog.html?slug=' + encodeURIComponent(p.blogId.slug) + '">' + e(p.blogId.name) + '</a>'
      : '') +
    '<div class="featured-story__footer">' +
    '<div class="post-entry__byline">' + avatarMarkup(p.authorId || authorName, 'sm') + '<span class="post-entry__autor">' + e(authorName) + '</span><span aria-hidden="true">·</span><time>' + e(date(p.publishedAt)) + '</time></div>' +
    renderEngagement(p) +
    '</div>' +
    '<a class="enlace featured-story__cta" href="' + href + '">Leer artículo →</a>' +
    '</div>' +
    '</div>' +
    '</div>' +
    '</article>';

  el.hidden = false;
  attachCoverFallbacks(el);
  attachAvatarFallbacks(el);
}

export async function categories(select, selected = '', key = idOf) {
  const data = items(await api('/categories'));
  select.replaceChildren(new Option('Selecciona una categoría', ''));
  data.forEach(c => select.add(new Option(c.name, key(c))));
  select.value = selected;
  return data;
}

const page = document.body.dataset.page;

if (page === 'index') {
  let current = 1;
  let revision = 0;
  const form = $('#filters');
  const results = $('#results');
  const featured = $('#featured');
  const chipsHost = $('#category-chips');
  const statsHost = $('#community-stats');
  const blogsHost = $('#blogs-grid');
  const feedTabs = $('#feed-tabs');
  let activeFeed = 'all';
  const params = new URLSearchParams(location.search);
  const communityCounts = { posts: null, blogs: null, categories: null };

  for (const field of ['q', 'author', 'tag']) {
    if (params.get(field) && form.elements[field]) {
      form.elements[field].value = params.get(field);
    }
  }
  if (params.get('sort') && form.elements.sort) {
    const validSorts = ['recent', 'popular', 'discussed', 'views'];
    if (validSorts.includes(params.get('sort'))) {
      form.elements.sort.value = params.get('sort');
    }
  }
  if (params.get('author') || params.get('tag')) {
    const more = $('#more-filters');
    if (more) more.open = true;
  }

  ready.then(user => {
    if (user && feedTabs) {
      feedTabs.hidden = false;
    }
    const link = $('#cta-link');
    if (!user || !link) return;
    const admin = user.role === 'admin';
    $('#cta-title').textContent = admin ? 'Modera la comunidad' : 'Sigue escribiendo';
    $('#cta-text').textContent = admin
      ? 'Revisa usuarios, blogs y publicaciones desde el panel de administración.'
      : 'Tu escritorio tiene tus borradores y tus artículos publicados.';
    link.textContent = admin ? 'Ir a administración' : 'Ir a mi escritorio';
    link.href = admin ? 'admin.html' : 'dashboard.html';
  });

  if (feedTabs) {
    feedTabs.addEventListener('click', ev => {
      const btn = ev.target.closest('[data-feed]');
      if (!btn || btn.dataset.feed === activeFeed) return;
      activeFeed = btn.dataset.feed;
      feedTabs.querySelectorAll('[data-feed]').forEach(tab => {
        const selected = tab.dataset.feed === activeFeed;
        tab.classList.toggle('is-active', selected);
        tab.setAttribute('aria-selected', String(selected));
      });
      load(1);
    });
  }

  function renderCommunityStats() {
    if (!statsHost) return;
    const parts = [];
    if (typeof communityCounts.posts === 'number') {
      parts.push(
        '<span class="portada__stat"><strong class="tabular-nums">' + e(communityCounts.posts) + '</strong> ' +
        (communityCounts.posts === 1 ? 'artículo' : 'artículos') + '</span>'
      );
    }
    if (typeof communityCounts.blogs === 'number') {
      parts.push(
        '<span class="portada__stat"><strong class="tabular-nums">' + e(communityCounts.blogs) + '</strong> ' +
        (communityCounts.blogs === 1 ? 'blog' : 'blogs') + '</span>'
      );
    }
    if (typeof communityCounts.categories === 'number') {
      parts.push(
        '<span class="portada__stat"><strong class="tabular-nums">' + e(communityCounts.categories) + '</strong> ' +
        (communityCounts.categories === 1 ? 'categoría' : 'categorías') + '</span>'
      );
    }
    statsHost.innerHTML = parts.join('<span class="portada__stat-sep" aria-hidden="true">·</span>');
  }

  function syncCategoryChips() {
    if (!chipsHost) return;
    const active = form.elements.category.value;
    chipsHost.querySelectorAll('[data-cat]').forEach(btn => {
      const isSelected = btn.dataset.cat === active;
      btn.classList.toggle('is-active', isSelected);
      btn.setAttribute('aria-pressed', String(isSelected));
    });
  }

  function renderCategoryChips(list) {
    if (!chipsHost) return;
    const active = form.elements.category.value;
    chipsHost.innerHTML =
      '<button type="button" class="filtro filtro--sm' + (!active ? ' is-active' : '') + '" data-cat="" aria-pressed="' + String(!active) + '">Todas</button>' +
      list.map(c => {
        const isSelected = active === c.slug;
        return (
          '<button type="button" class="filtro filtro--sm' + (isSelected ? ' is-active' : '') +
          '" data-cat="' + e(c.slug) + '" aria-pressed="' + String(isSelected) + '">' +
          e(c.name) + '</button>'
        );
      }).join('');
  }

  if (chipsHost) {
    chipsHost.addEventListener('click', ev => {
      const btn = ev.target.closest('[data-cat]');
      if (!btn) return;
      form.elements.category.value = btn.dataset.cat;
      syncCategoryChips();
      load(1);
    });
  }

  async function load(p = 1) {
    current = p;
    const v = ++revision;

    loading(results);
    if (featured) {
      featured.hidden = true;
      featured.replaceChildren();
    }
    $('#pagination').replaceChildren();
    const values = Object.fromEntries(new FormData(form));
    const sort = values.sort || 'recent';
    const hasFilters = Boolean(
      (values.q && values.q.trim()) ||
      values.category ||
      (values.author && values.author.trim()) ||
      (values.tag && values.tag.trim())
    );

    try {
      const data = await api('/posts?' + query({
        ...values,
        following: activeFeed === 'following' ? 'true' : '',
        page: p,
        limit: 9,
        sort
      }));
      if (v !== revision) return;

      const list = items(data);
      const total = payload(data)?.pagination?.total;
      if (!hasFilters && activeFeed === 'all' && typeof total === 'number') {
        communityCounts.posts = total;
        renderCommunityStats();
      }

      if (activeFeed === 'following' && !hasFilters && !list.length) {
        if (featured) {
          featured.hidden = true;
          featured.replaceChildren();
        }
        empty(results, 'Aún no sigues blogs con publicaciones. Explora la comunidad y sigue los blogs que te interesen.');
      } else if (p === 1 && !hasFilters && activeFeed === 'all' && list.length && featured) {
        renderFeatured(list[0], featured, sort);
        if (list.length > 1) {
          cards(list.slice(1), results, { privateView: false });
        } else {
          results.replaceChildren();
        }
      } else {
        if (featured) {
          featured.hidden = true;
          featured.replaceChildren();
        }
        cards(list, results, { privateView: false });
      }
      pager($('#pagination'), data, p, load);
    } catch (err) {
      if (v === revision) failure(results, err, () => load(current));
    }
  }

  async function loadCommunityBlogs() {
    if (!blogsHost) return;
    loading(blogsHost);
    try {
      const res = await api('/blogs?limit=6');
      const data = payload(res);
      const list = items(res);
      communityCounts.blogs = typeof data?.total === 'number' ? data.total : list.length;
      renderCommunityStats();

      if (!list.length) {
        empty(blogsHost, 'Todavía no hay blogs públicos registrados. Crea el tuyo para inaugurar la comunidad.');
        return;
      }

      blogsHost.innerHTML =
        '<div class="row g-4">' +
        list.map(b => {
          const href = 'blog.html?slug=' + encodeURIComponent(b.slug);
          const logo = safeImageURL(b.logoUrl);
          const count = b.postsCount || 0;
          const countLabel = count === 1 ? '1 artículo' : count + ' artículos';
          const followers = b.followersCount || 0;
          const followersLabel = followers === 1 ? '1 seguidor' : followers + ' seguidores';
          return (
            '<div class="col-12 col-md-6 col-lg-4">' +
            '<article class="blog-card">' +
            '<div class="blog-card__head">' +
            '<div class="blog-card__mark">' +
            (logo
              ? '<img src="' + e(logo) + '" alt="" loading="lazy" data-monogram="' + e(monogram(b.name)) + '">'
              : '<span>' + e(monogram(b.name)) + '</span>') +
            '</div>' +
            '<div class="min-w-0">' +
            '<h3 class="blog-card__titulo"><a href="' + href + '">' + e(b.name) + '</a></h3>' +
            '<p class="blog-card__autor">' + avatarMarkup(b.owner || 'Autor', 'xs') + '<span>Por ' + e(b.owner?.name || 'Autor') + '</span></p>' +
            '</div>' +
            '</div>' +
            '<p class="blog-card__desc">' + e(b.description || 'Publicación independiente dentro de Punto.') + '</p>' +
            '<div class="blog-card__footer">' +
            '<span class="blog-card__count tabular-nums">' + e(countLabel) + ' · ' + e(followersLabel) + '</span>' +
            '<a class="enlace" href="' + href + '">Visitar blog →</a>' +
            '</div>' +
            '</article>' +
            '</div>'
          );
        }).join('') +
        '</div>';

      attachAvatarFallbacks(blogsHost);
      blogsHost.querySelectorAll('.blog-card__mark img').forEach(img => {
        img.addEventListener('error', () => {
          const box = img.parentElement;
          if (box) box.innerHTML = '<span>' + e(img.dataset.monogram || 'P') + '</span>';
        }, { once: true });
      });
    } catch (err) {
      failure(blogsHost, err, loadCommunityBlogs);
    }
  }

  let typing;

  form.elements.q.addEventListener('input', () => {
    clearTimeout(typing);
    typing = setTimeout(() => load(1), 300);
  });

  form.elements.category.addEventListener('change', () => {
    syncCategoryChips();
    load(1);
  });

  if (form.elements.sort) {
    form.elements.sort.addEventListener('change', () => load(1));
  }

  form.onsubmit = ev => {
    ev.preventDefault();
    clearTimeout(typing);
    load(1);
  };

  form.onreset = () => {
    clearTimeout(typing);
    history.replaceState(null, '', 'index.html');
    setTimeout(() => {
      syncCategoryChips();
      load(1);
    }, 0);
  };

  async function loadCategories() {
    const initialCategory = params.get('category') || '';
    try {
      const list = await categories(form.elements.category, initialCategory, c => c.slug);
      form.elements.category.options[0].textContent = 'Todas las categorías';
      communityCounts.categories = list.length;
      renderCommunityStats();
      renderCategoryChips(list);
      $('#filter-status').replaceChildren();
      if (initialCategory) load(1);
    } catch (err) {
      const host = $('#filter-status');
      host.innerHTML =
        '<div class="inline-notice" role="status">' +
        '<span>No se pudieron cargar las categorías. ' + e(err.message) + '</span>' +
        '<button type="button" class="filtro filtro--sm" id="retry-cats">Reintentar</button>' +
        '</div>';
      $('#retry-cats', host).onclick = loadCategories;
    }
  }

  loadCategories();
  loadCommunityBlogs();
  load(1);
}

if (page === 'dashboard') {
  (async () => {
    if (!await requireUser()) return;

    async function loadMetrics() {
      loading($('#metrics'));
      try {
        const d = payload(await api('/me/stats'));
        $('#metrics').innerHTML =
          '<div class="kpi-strip kpi-strip-5">' +
          [
            ['Publicaciones', d.posts],
            ['Borradores', d.drafts],
            ['Lecturas', d.views],
            ['Comentarios', d.comments],
            ['Me gusta', d.reactions]
          ].map(([label, n]) =>
            '<div class="kpi-cell">' +
            '<span class="kpi-label">' + label + '</span>' +
            '<strong class="kpi-value">' + e(n ?? 0) + '</strong>' +
            '</div>'
          ).join('') +
          '</div>';
        return d;
      } catch (err) {
        failure($('#metrics'), err, loadMetrics);
        return null;
      }
    }

    async function loadOnboarding(statsPromise) {
      const host = $('#onboarding');
      if (!host) return;
      try {
        const stats = await statsPromise;
        if (!stats) {
          host.hidden = true;
          return;
        }
        let blog = null;
        try {
          blog = payload(await api('/me/blog'));
        } catch (err) {
          if (err.status !== 404) throw err;
        }

        const published = Math.max(0, (stats.posts || 0) - (stats.drafts || 0));
        const steps = [
          {
            done: Boolean(blog),
            title: 'Crea tu blog',
            text: 'Elige un nombre y una dirección propia para tu espacio.',
            href: 'blog-settings.html',
            cta: 'Crear mi blog'
          },
          {
            done: published > 0,
            title: 'Publica tu primer artículo',
            text: 'Escribe un borrador y publícalo cuando esté listo.',
            href: 'editor.html',
            cta: 'Escribir artículo'
          },
          {
            done: Boolean(blog?.coverUrl),
            title: 'Dale cara a tu blog',
            text: 'Sube una portada para que tu espacio se reconozca.',
            href: 'blog-settings.html',
            cta: 'Personalizar'
          }
        ];

        const pending = steps.filter(s => !s.done).length;
        if (!pending) {
          host.hidden = true;
          return;
        }

        $('#onboarding-progress').textContent = (steps.length - pending) + ' de ' + steps.length + ' completados';
        $('#onboarding-steps').innerHTML = steps.map((s, i) =>
          '<li class="paso' + (s.done ? ' paso--hecho' : '') + '">' +
          '<span class="paso__n" aria-hidden="true">' + (i + 1) + '</span>' +
          '<h3>' + e(s.title) + '</h3>' +
          '<p>' + e(s.text) + '</p>' +
          (s.done
            ? '<span class="paso__estado"><i class="bi bi-check2" aria-hidden="true"></i> Hecho</span>'
            : '<a class="filtro filtro--sm" href="' + e(s.href) + '">' + e(s.cta) + '</a>') +
          '</li>'
        ).join('');
        host.hidden = false;
      } catch {
        host.hidden = true;
      }
    }

    async function loadRecent() {
      loading($('#recent'));
      try {
        const list = items(await api('/me/posts?limit=5&sort=-updatedAt'));
        if (!list.length) {
          empty($('#recent'), 'Aún no tienes publicaciones. Empieza escribiendo tu primer borrador.');
          return;
        }
        $('#recent').innerHTML =
          '<ul class="recent-list">' +
          list.map(p =>
            '<li class="recent-list__item">' +
            '<a class="recent-list__title" href="editor.html?id=' + encodeURIComponent(idOf(p)) + '">' +
            e(p.title || 'Sin título') +
            '</a>' +
            '<div class="recent-list__meta">' +
            statusBadge(p.status) +
            '<span class="tabular-nums">' + e(date(p.updatedAt)) + '</span>' +
            '</div>' +
            '</li>'
          ).join('') +
          '</ul>';
      } catch (err) {
        failure($('#recent'), err, loadRecent);
      }
    }

    async function loadSaved() {
      const host = $('#saved-posts');
      if (!host) return;
      loading(host);
      try {
        const list = items(await api('/me/bookmarks?limit=6'));
        if (!list.length) {
          empty(host, 'Todavía no has guardado artículos. Usa el botón Guardar en cualquier lectura para tenerla aquí.');
          return;
        }
        host.innerHTML =
          '<ul class="recent-list">' +
          list.map(p =>
            '<li class="recent-list__item">' +
            '<div class="min-w-0">' +
            '<a class="recent-list__title" href="post.html?slug=' + encodeURIComponent(p.slug) + '">' +
            e(p.title || 'Sin título') +
            '</a>' +
            '<div class="saved-item__sub">' +
            e(p.categoryId?.name || 'Publicación') +
            ' · ' + e(p.authorId?.name || 'Autor') +
            (p.readingMinutes ? ' · ' + e(p.readingMinutes) + ' min' : '') +
            '</div>' +
            '</div>' +
            '<div class="recent-list__meta">' +
            '<a class="filtro filtro--sm" href="post.html?slug=' + encodeURIComponent(p.slug) + '">Leer</a>' +
            '<button type="button" class="enlace enlace--peligro" data-unsave="' + e(idOf(p)) + '">Quitar</button>' +
            '</div>' +
            '</li>'
          ).join('') +
          '</ul>';
      } catch (err) {
        failure(host, err, loadSaved);
      }
    }

    const savedHost = $('#saved-posts');
    if (savedHost) {
      savedHost.addEventListener('click', async ev => {
        const btn = ev.target.closest('[data-unsave]');
        if (!btn) return;
        btn.disabled = true;
        try {
          await api('/posts/' + encodeURIComponent(btn.dataset.unsave) + '/bookmark', { method: 'DELETE' });
          notice($('#page-status'), 'Artículo quitado de guardados.', 'success');
          await loadSaved();
        } catch (err) {
          notice($('#page-status'), err.message);
          btn.disabled = false;
        }
      });
    }

    const metricsPromise = loadMetrics();
    await Promise.allSettled([metricsPromise, loadOnboarding(metricsPromise), loadRecent(), loadSaved()]);
  })();
}

if (page === 'my-posts') {
  (async () => {
    if (!await requireUser()) return;

    let current = 1;
    let revision = 0;
    const filtersForm = $('#own-filters');

    async function load(p = 1) {
      current = p;
      const rev = ++revision;

      $('#pagination').replaceChildren();
      loading($('#own-posts'));

      try {
        const d = await api('/me/posts?' + query({
          ...Object.fromEntries(new FormData(filtersForm)),
          page: p,
          limit: 10
        }));
        if (rev !== revision) return;

        const list = items(d);
        if (!list.length) {
          empty($('#own-posts'), 'Aún no tienes publicaciones en este estado.');
        } else {
          $('#own-posts').innerHTML =
            '<div class="editorial-table-wrap"><div class="table-responsive"><table class="table">' +
            '<caption class="visually-hidden">Tus publicaciones</caption>' +
            '<thead><tr><th>Título</th><th>Estado</th><th>Actualización</th><th>Acciones</th></tr></thead>' +
            '<tbody>' +
            list.map(p =>
              '<tr>' +
              '<td>' +
              '<a class="table-primary-link" href="editor.html?id=' + encodeURIComponent(idOf(p)) + '">' +
              e(p.title || 'Sin título') +
              '</a>' +
              (p.categoryId?.name ? '<div class="table-subline">' + e(p.categoryId.name) + '</div>' : '') +
              '</td>' +
              '<td>' + statusBadge(p.status) + '</td>' +
              '<td class="tabular-nums">' + e(date(p.updatedAt)) + '</td>' +
              '<td><div class="table-actions">' +
              '<a class="filtro filtro--sm" href="editor.html?id=' + encodeURIComponent(idOf(p)) + '">Editar</a>' +
              (p.status === 'published' && p.slug
                ? '<a class="enlace" href="post.html?slug=' + encodeURIComponent(p.slug) + '">Ver</a>'
                : '') +
              (p.status !== 'archived'
                ? '<button type="button" class="btn btn-outline-danger" data-archive="' + e(idOf(p)) + '">Archivar</button>'
                : '') +
              '</div></td>' +
              '</tr>'
            ).join('') +
            '</tbody></table></div></div>';
        }

        pager($('#pagination'), d, p, load);
      } catch (err) {
        if (rev === revision) failure($('#own-posts'), err, () => load(current));
      }
    }

    filtersForm.onsubmit = ev => {
      ev.preventDefault();
      load(1);
    };

    filtersForm.onreset = () => setTimeout(() => load(1), 0);

    filtersForm.querySelectorAll('input[name="status"]').forEach(radio => {
      radio.addEventListener('change', () => load(1));
    });

    $('#own-posts').onclick = async ev => {
      const b = ev.target.closest('[data-archive]');
      if (!b || !await confirmAction('Archivar publicación', 'Dejará de mostrarse en el sitio público y no podrás editarla ni volver a publicarla.')) return;

      b.disabled = true;
      try {
        await api('/posts/' + encodeURIComponent(b.dataset.archive), { method: 'DELETE' });
        notice($('#page-status'), 'Publicación archivada.', 'success');
        await load(current);
      } catch (err) {
        notice($('#page-status'), err.message);
        b.disabled = false;
      }
    };

    load(1);
  })();
}

if (page === 'editor') {
  (async () => {
    if (!await requireUser()) return;

    const form = $('#editor-form');
    let id = new URLSearchParams(location.search).get('id');
    let dirty = false;
    const fieldset = $('fieldset', form);
    const coverPreview = $('#editor-cover-preview');
    const contentField = form.elements.content;
    const previewPane = $('#editor-preview');
    const tabWrite = $('#tab-write');
    const tabPreview = $('#tab-preview');
    const mdActions = $('#md-actions');

    fieldset.disabled = true;

    function setEditorMode(mode) {
      const isPreview = mode === 'preview';
      if (contentField) contentField.hidden = isPreview;
      if (previewPane) {
        previewPane.hidden = !isPreview;
        if (isPreview) {
          const rendered = renderMarkdown(contentField?.value || '');
          previewPane.innerHTML = rendered || '<p class="ayuda">Todavía no has escrito contenido para previsualizar.</p>';
        }
      }
      if (mdActions) mdActions.hidden = isPreview;
      if (tabWrite) {
        tabWrite.classList.toggle('is-active', !isPreview);
        tabWrite.setAttribute('aria-selected', String(!isPreview));
      }
      if (tabPreview) {
        tabPreview.classList.toggle('is-active', isPreview);
        tabPreview.setAttribute('aria-selected', String(isPreview));
      }
    }

    function applyMarkdown(kind) {
      if (!contentField || contentField.disabled) return;
      const start = contentField.selectionStart ?? contentField.value.length;
      const end = contentField.selectionEnd ?? contentField.value.length;
      const val = contentField.value;
      const selected = val.slice(start, end);
      let replacement = '';
      let cursorStart = start;
      let cursorEnd = end;

      if (kind === 'bold') {
        const inner = selected || 'texto en negrita';
        replacement = '**' + inner + '**';
        cursorStart = start + 2;
        cursorEnd = cursorStart + inner.length;
      } else if (kind === 'italic') {
        const inner = selected || 'texto en cursiva';
        replacement = '*' + inner + '*';
        cursorStart = start + 1;
        cursorEnd = cursorStart + inner.length;
      } else if (kind === 'code') {
        if (selected.includes('\n')) {
          replacement = '\n```\n' + selected + '\n```\n';
          cursorStart = start + 5;
          cursorEnd = cursorStart + selected.length;
        } else {
          const inner = selected || 'codigo';
          replacement = '`' + inner + '`';
          cursorStart = start + 1;
          cursorEnd = cursorStart + inner.length;
        }
      } else if (kind === 'link') {
        const inner = selected || 'texto del enlace';
        replacement = '[' + inner + '](https://)';
        cursorStart = start + inner.length + 3;
        cursorEnd = cursorStart + 8;
      } else if (kind === 'h2') {
        const prefix = start > 0 && val[start - 1] !== '\n' ? '\n\n## ' : '## ';
        const inner = selected || 'Subtítulo';
        replacement = prefix + inner;
        cursorStart = start + prefix.length;
        cursorEnd = cursorStart + inner.length;
      } else if (kind === 'quote') {
        const inner = selected || 'Cita destacada';
        const prefix = start > 0 && val[start - 1] !== '\n' ? '\n\n' : '';
        replacement = prefix + inner.split('\n').map(l => '> ' + l).join('\n');
        cursorStart = start + prefix.length + 2;
        cursorEnd = start + replacement.length;
      } else if (kind === 'list') {
        const inner = selected || 'Elemento de lista';
        const prefix = start > 0 && val[start - 1] !== '\n' ? '\n\n' : '';
        replacement = prefix + inner.split('\n').map(l => '- ' + l).join('\n');
        cursorStart = start + prefix.length + 2;
        cursorEnd = start + replacement.length;
      } else {
        return;
      }

      contentField.focus();
      contentField.setSelectionRange(start, end);
      if (!document.execCommand || !document.execCommand('insertText', false, replacement)) {
        contentField.value = val.slice(0, start) + replacement + val.slice(end);
        form.dispatchEvent(new Event('input', { bubbles: true }));
      }
      contentField.setSelectionRange(cursorStart, cursorEnd);
    }

    if (tabWrite) tabWrite.addEventListener('click', () => setEditorMode('write'));
    if (tabPreview) tabPreview.addEventListener('click', () => setEditorMode('preview'));
    if (mdActions) {
      mdActions.addEventListener('click', ev => {
        const btn = ev.target.closest('[data-md]');
        if (btn) applyMarkdown(btn.dataset.md);
      });
    }
    if (contentField) {
      contentField.addEventListener('keydown', ev => {
        if (!(ev.ctrlKey || ev.metaKey)) return;
        const key = ev.key.toLowerCase();
        if (key === 'b') {
          ev.preventDefault();
          applyMarkdown('bold');
        } else if (key === 'i') {
          ev.preventDefault();
          applyMarkdown('italic');
        }
      });
    }

    function autoResizeField(field) {
      if (!field) return;
      field.style.height = 'auto';
      field.style.height = field.scrollHeight + 'px';
    }

    function autoResizeAll() {
      autoResizeField(form.elements.title);
      autoResizeField(form.elements.excerpt);
    }

    form.elements.title.addEventListener('keydown', ev => {
      if (ev.key === 'Enter') {
        ev.preventDefault();
        form.elements.excerpt?.focus();
      }
    });

    function updateReadingStats() {
      const { words, minutes } = readingStats(form.elements.content.value);
      const wordLabel = words === 1 ? 'palabra' : 'palabras';
      $('#reading-stats').textContent = `${words} ${wordLabel} · ${minutes} min`;
    }

    function updateCoverPreview(rawUrl) {
      const url = safeImageURL(rawUrl ?? form.elements.coverUrl.value.trim());
      if (!url) {
        coverPreview.hidden = true;
        coverPreview.removeAttribute('src');
        return;
      }
      coverPreview.onerror = () => { coverPreview.hidden = true; };
      coverPreview.onload = () => { coverPreview.hidden = false; };
      coverPreview.src = url;
    }

    const coverPicker = bindImagePicker({
      form,
      hiddenInput: $('#coverUrl'),
      urlInput: $('#coverUrl-input'),
      fileInput: $('#coverUrl-file'),
      uploadBtn: $('#coverUrl-upload'),
      clearBtn: $('#coverUrl-clear'),
      statusEl: $('#coverUrl-status'),
      preset: 'cover',
      onChange: updateCoverPreview
    });

    function show(post) {
      form.elements.slug.value = post.slug || '';
      $('#editor-state').innerHTML = statusBadge(post.status);
      $('#unpublish').hidden = post.status !== 'published';
    }

    async function hasBlog() {
      try {
        await api('/me/blog');
        return true;
      } catch (err) {
        if (err.status !== 404) throw err;
        const host = $('#editor-load');
        host.innerHTML =
          '<div class="alert alert-warning error-banner" role="alert">' +
          '<span class="error-banner-text"><span>Antes de escribir necesitas crear y configurar tu blog.</span></span>' +
          '<a class="btn-guardar btn-sm" href="blog-settings.html">Configurar mi blog</a>' +
          '</div>';
        return false;
      }
    }

    async function loadCategoriesSafe(selected = '') {
      const catStatus = $('#category-status');
      try {
        await categories(form.elements.categoryId, selected);
        catStatus.replaceChildren();
      } catch (err) {
        catStatus.innerHTML =
          '<div class="inline-notice mt-1" role="status">' +
          '<span>No se pudieron cargar las categorías.</span>' +
          '<button type="button" class="filtro filtro--sm" id="retry-editor-cats">Reintentar</button>' +
          '</div>';
        $('#retry-editor-cats', catStatus).onclick = () => loadCategoriesSafe(selected);
      }
    }

    async function load() {
      try {
        if (!id && !await hasBlog()) return;

        const post = id ? payload(await api('/me/posts/' + encodeURIComponent(id))).post : null;
        await loadCategoriesSafe(post?.categoryId?._id || '');

        if (post) {
          for (const key of ['title', 'excerpt', 'content']) {
            if (form.elements[key]) form.elements[key].value = post[key] || '';
          }
          coverPicker.setValue(post.coverUrl || '');
          form.elements.tags.value = (post.tags || []).join(', ');
          show(post);
        }

        updateReadingStats();
        updateCoverPreview(coverPicker.getValue());
        autoResizeAll();

        if (post?.status === 'archived') {
          notice($('#editor-load'), 'Este artículo está archivado y no se puede editar.', 'warning');
          return;
        }

        fieldset.disabled = false;
        $('#editor-load').replaceChildren();
      } catch (err) {
        failure($('#editor-load'), err, load);
      }
    }

    form.oninput = () => {
      dirty = true;
      $('#save-state').textContent = 'Cambios sin guardar';
      updateReadingStats();
      autoResizeAll();
    };

    window.addEventListener('beforeunload', ev => {
      if (dirty) {
        ev.preventDefault();
        ev.returnValue = '';
      }
    });

    form.onsubmit = ev => {
      ev.preventDefault();
      const publish = ev.submitter?.value === 'publish';

      submit(form, async values => {
        if (publish && values.content.trim().length < 50) {
          throw new Error('Para publicar necesitas al menos 50 caracteres de contenido.');
        }

        values.tags = values.tags.split(',').map(s => s.trim()).filter(Boolean);
        delete values.slug;

        let saved = payload(await api(id ? '/posts/' + encodeURIComponent(id) : '/posts', {
          method: id ? 'PUT' : 'POST',
          body: values
        })).post;

        if (!id) {
          id = idOf(saved);
          if (!id) throw new Error('La API no devolvió el identificador de la publicación.');
          history.replaceState(null, '', 'editor.html?id=' + encodeURIComponent(id));
        }

        show(saved);
        coverPicker.setValue(saved.coverUrl || '');

        if (publish) {
          saved = payload(await api('/posts/' + encodeURIComponent(id) + '/publish', {
            method: 'PATCH',
            body: { published: true }
          })).post;
          show(saved);
        }

        dirty = false;
        $('#save-state').textContent = 'Guardado';
      }, publish ? 'Publicación disponible para tus lectores.' : 'Borrador guardado.');
    };

    $('#unpublish').onclick = async () => {
      if (!await confirmAction('Despublicar artículo', 'Volverá a borrador y dejará de ser visible públicamente.')) return;

      const b = $('#unpublish');
      b.disabled = true;

      try {
        show(payload(await api('/posts/' + encodeURIComponent(id) + '/publish', {
          method: 'PATCH',
          body: { published: false }
        })).post);
        notice($('#page-status'), 'Artículo despublicado.', 'success');
      } catch (err) {
        notice($('#page-status'), err.message);
      } finally {
        b.disabled = false;
      }
    };

    load();
  })();
}

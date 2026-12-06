import {
  api,
  $,
  payload,
  items,
  idOf,
  escapeHTML as e,
  safeURL,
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
import { requireUser } from './auth.js';

function postHref(p, privateView) {
  return privateView
    ? 'editor.html?id=' + encodeURIComponent(idOf(p))
    : 'post.html?slug=' + encodeURIComponent(p.slug);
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
      const img = safeURL(p.coverUrl);
      const authorName = p.authorId?.name || 'Autor';
      return (
        '<div class="' + colClass + '">' +
        '<article class="post-entry">' +
        (img
          ? '<a class="post-entry__media" href="' + href + '" aria-label="Leer ' + e(p.title || 'Sin título') + '">' +
            '<img src="' + e(img) + '" alt="" loading="lazy">' +
            '</a>'
          : '') +
        '<div class="post-entry__cat">' + e(p.categoryId?.name || 'Publicación') + '</div>' +
        '<h2 class="post-entry__titulo"><a href="' + href + '">' + e(p.title || 'Sin título') + '</a></h2>' +
        (p.excerpt ? '<p class="post-entry__extracto">' + e(p.excerpt) + '</p>' : '') +
        '<div class="post-entry__meta">' +
        (privateView
          ? statusBadge(p.status) + '<span>' + e(date(p.updatedAt)) + '</span>'
          : '<span class="post-entry__autor">' + e(authorName) + '</span><span aria-hidden="true">·</span><time>' + e(date(p.publishedAt)) + '</time>') +
        '</div>' +
        '</article>' +
        '</div>'
      );
    }).join('') +
    '</div>';

  el.querySelectorAll('.post-entry__media img').forEach(img => {
    img.addEventListener('error', () => {
      img.closest('.post-entry__media')?.remove();
    }, { once: true });
  });
}

export async function categories(select, selected = '', key = idOf) {
  const data = items(await api('/categories'));
  select.replaceChildren(new Option('Selecciona una categoría', ''));
  data.forEach(c => select.add(new Option(c.name, key(c))));
  select.value = selected;
}

const page = document.body.dataset.page;

if (page === 'index') {
  let current = 1;
  let revision = 0;
  const form = $('#filters');
  const results = $('#results');
  const params = new URLSearchParams(location.search);

  for (const field of ['q', 'author', 'tag']) {
    if (params.get(field) && form.elements[field]) {
      form.elements[field].value = params.get(field);
    }
  }
  if (params.get('author') || params.get('tag')) {
    const more = $('#more-filters');
    if (more) more.open = true;
  }

  async function load(p = 1) {
    current = p;
    const v = ++revision;

    loading(results);
    $('#pagination').replaceChildren();
    const values = Object.fromEntries(new FormData(form));

    try {
      const data = await api('/posts?' + query({
        ...values,
        page: p,
        limit: 9,
        sort: '-publishedAt'
      }));
      if (v !== revision) return;

      cards(items(data), results, { privateView: false });
      pager($('#pagination'), data, p, load);
    } catch (err) {
      if (v === revision) failure(results, err, () => load(current));
    }
  }

  let typing;

  form.elements.q.addEventListener('input', () => {
    clearTimeout(typing);
    typing = setTimeout(() => load(1), 300);
  });

  form.onsubmit = ev => {
    ev.preventDefault();
    clearTimeout(typing);
    load(1);
  };

  form.onreset = () => {
    clearTimeout(typing);
    history.replaceState(null, '', 'index.html');
    setTimeout(() => load(1), 0);
  };

  async function loadCategories() {
    const initialCategory = params.get('category') || '';
    try {
      await categories(form.elements.category, initialCategory, c => c.slug);
      form.elements.category.options[0].textContent = 'Todas las categorías';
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
          '<div class="kpi-strip">' +
          [
            ['Publicaciones', d.posts],
            ['Borradores', d.drafts],
            ['Comentarios', d.comments],
            ['Me gusta', d.reactions]
          ].map(([label, n]) =>
            '<div class="kpi-cell">' +
            '<span class="kpi-label">' + label + '</span>' +
            '<strong class="kpi-value">' + e(n ?? 0) + '</strong>' +
            '</div>'
          ).join('') +
          '</div>';
      } catch (err) {
        failure($('#metrics'), err, loadMetrics);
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

    await Promise.allSettled([loadMetrics(), loadRecent()]);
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

    fieldset.disabled = true;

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

    function updateCoverPreview() {
      const url = safeURL(form.elements.coverUrl.value.trim());
      if (!url) {
        coverPreview.hidden = true;
        coverPreview.removeAttribute('src');
        return;
      }
      coverPreview.onerror = () => { coverPreview.hidden = true; };
      coverPreview.onload = () => { coverPreview.hidden = false; };
      coverPreview.src = url;
    }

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
          for (const key of ['title', 'excerpt', 'content', 'coverUrl']) {
            if (form.elements[key]) form.elements[key].value = post[key] || '';
          }
          form.elements.tags.value = (post.tags || []).join(', ');
          show(post);
        }

        updateReadingStats();
        updateCoverPreview();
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

    form.elements.coverUrl.addEventListener('change', updateCoverPreview);
    form.elements.coverUrl.addEventListener('input', updateCoverPreview);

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

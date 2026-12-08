import {
  api,
  $,
  payload,
  items,
  idOf,
  escapeHTML as e,
  postCoverUrl,
  defaultCoverUrl,
  avatarMarkup,
  attachAvatarFallbacks,
  renderMarkdown,
  date,
  readingStats,
  loading,
  empty,
  failure,
  submit,
  notice,
  confirmAction,
  pager
} from './apiClient.js';
import { ready, currentUser } from './auth.js';

if (document.body.dataset.page === 'post') {
  const slug = new URLSearchParams(location.search).get('slug');
  let post;
  let current = 1;
  let revision = 0;

  async function comments(page = 1) {
    current = page;
    const rev = ++revision;

    $('#comment-pages').replaceChildren();
    loading($('#comments-list'));

    try {
      const d = await api('/posts/' + encodeURIComponent(idOf(post)) + '/comments?page=' + page + '&limit=10');
      if (rev !== revision) return;

      const list = items(d);
      if (!list.length) {
        empty($('#comments-list'), 'Sé la primera persona en dejar un comentario.');
      } else {
        $('#comments-list').innerHTML = list.map(c => {
          const authorName = c.authorId?.name || 'Usuario';
          const isMine = currentUser() && idOf(c.authorId) === idOf(currentUser());
          const canModerate = currentUser() && (
            currentUser().role === 'admin' ||
            [idOf(post.authorId), idOf(c.authorId)].includes(idOf(currentUser()))
          );
          const isEdited = c.updatedAt && c.createdAt && (Date.parse(c.updatedAt) - Date.parse(c.createdAt) > 1500);
          return (
            '<article class="comment-item" data-comment-id="' + e(idOf(c)) + '">' +
            '<div class="comment-head">' +
            '<div class="comment-author">' +
            avatarMarkup(c.authorId || authorName, 'sm') +
            '<strong>' + e(authorName) + '</strong>' +
            '</div>' +
            '<time class="footer-note"' + (isEdited ? ' title="Editado el ' + e(date(c.updatedAt)) + '"' : '') + '>' + e(date(c.createdAt)) + (isEdited ? ' · editado' : '') + '</time>' +
            '</div>' +
            '<p class="comment-body preserve">' + e(c.body) + '</p>' +
            ((isMine || canModerate)
              ? '<div class="comment-actions">' +
                (isMine ? '<button type="button" class="enlace" data-edit="' + e(idOf(c)) + '">Editar</button>' : '') +
                (canModerate ? '<button type="button" class="enlace enlace--peligro" data-moderate="' + e(idOf(c)) + '">Ocultar comentario</button>' : '') +
                '</div>'
              : '') +
            '</article>'
          );
        }).join('');
        attachAvatarFallbacks($('#comments-list'));
      }

      pager($('#comment-pages'), d, page, comments);
    } catch (err) {
      if (rev === revision) failure($('#comments-list'), err, () => comments(page));
    }
  }

  const reactionsPath = () => '/posts/' + encodeURIComponent(idOf(post)) + '/reactions';
  const bookmarkPath = () => '/posts/' + encodeURIComponent(idOf(post)) + '/bookmark';
  let liked = false;
  let saved = false;
  let followingBlog = false;

  function showReactions({ counts, mine = [] }) {
    liked = mine.includes('like');
    const total = counts?.like ?? 0;
    const btn = $('#like');
    btn.innerHTML =
      '<i class="bi ' + (liked ? 'bi-heart-fill' : 'bi-heart') + '" aria-hidden="true"></i>' +
      '<span>' + (liked ? 'Te gusta' : 'Me gusta') + ' · ' + e(total) + '</span>';
    btn.setAttribute('aria-pressed', String(liked));
    btn.disabled = !currentUser();
  }

  function showBookmark(isSaved) {
    saved = Boolean(isSaved);
    const btn = $('#bookmark-post');
    if (!btn) return;
    btn.innerHTML =
      '<i class="bi ' + (saved ? 'bi-bookmark-fill' : 'bi-bookmark') + '" aria-hidden="true"></i>' +
      '<span>' + (saved ? 'Guardado' : 'Guardar') + '</span>';
    btn.setAttribute('aria-pressed', String(saved));
    btn.classList.toggle('is-active', saved);
    btn.disabled = !currentUser();
  }

  async function loadBookmark() {
    try {
      const data = payload(await api(bookmarkPath()));
      showBookmark(data?.saved);
    } catch {
      showBookmark(false);
    }
  }

  async function reactions() {
    try {
      showReactions(payload(await api(reactionsPath())));
    } catch (err) {
      notice($('#interaction-status'), err.message);
    }
  }

  const progressBar = $('#reading-progress');
  let progressTick = false;

  function updateReadingProgress() {
    progressTick = false;
    if (!progressBar) return;
    const article = $('#article');
    if (!article || article.hidden) {
      progressBar.style.transform = 'scaleX(0)';
      return;
    }
    const contentEl = $('#article-content');
    const target = contentEl || article;
    const rect = target.getBoundingClientRect();
    const start = rect.top + window.scrollY - 80;
    const end = rect.bottom + window.scrollY - window.innerHeight * 0.65;
    const span = Math.max(1, end - start);
    const ratio = Math.min(1, Math.max(0, (window.scrollY - start) / span));
    progressBar.style.transform = 'scaleX(' + ratio.toFixed(4) + ')';
  }

  window.addEventListener('scroll', () => {
    if (!progressTick) {
      progressTick = true;
      requestAnimationFrame(updateReadingProgress);
    }
  }, { passive: true });
  window.addEventListener('resize', updateReadingProgress, { passive: true });

  function renderAuthorCard(p) {
    const card = $('#author-card');
    if (!card || !p?.authorId) return;
    const author = p.authorId;
    const blog = p.blogId;
    const authorName = author.name || 'Autor';
    const bio = author.bio || 'Autor independiente en Punto.';
    const isOwnBlog = currentUser() && idOf(author) === idOf(currentUser());
    card.innerHTML =
      '<div class="author-card__inner">' +
      avatarMarkup(author, 'lg') +
      '<div class="author-card__info">' +
      '<span class="author-card__label">Sobre el autor</span>' +
      '<h2 id="author-card-name" class="author-card__name">' + e(authorName) + '</h2>' +
      (author.username ? '<p class="author-card__handle">@' + e(author.username) + '</p>' : '') +
      '<p class="author-card__bio">' + e(bio) + '</p>' +
      '</div>' +
      '<div class="author-card__actions">' +
      (blog && idOf(blog) && !isOwnBlog
        ? '<button type="button" id="author-follow-btn" class="filtro filtro--sm" aria-pressed="false" disabled>Seguir blog</button>'
        : '') +
      (blog?.slug
        ? '<a class="enlace" href="blog.html?slug=' + encodeURIComponent(blog.slug) + '">Visitar ' + e(blog.name || 'blog') + ' →</a>'
        : '') +
      '</div>' +
      '</div>';
    card.hidden = false;
    attachAvatarFallbacks(card);

    const followBtn = $('#author-follow-btn', card);
    if (followBtn && blog && idOf(blog)) {
      const blogId = idOf(blog);
      const paintFollow = ({ following, followersCount }) => {
        followingBlog = Boolean(following);
        const countText = typeof followersCount === 'number' ? ' · ' + followersCount : '';
        followBtn.textContent = (followingBlog ? 'Siguiendo' : 'Seguir blog') + countText;
        followBtn.setAttribute('aria-pressed', String(followingBlog));
        followBtn.classList.toggle('is-active', followingBlog);
        followBtn.disabled = !currentUser();
      };

      api('/blogs/' + encodeURIComponent(blogId) + '/follow')
        .then(res => paintFollow(payload(res)))
        .catch(() => { followBtn.hidden = true; });

      followBtn.onclick = async () => {
        followBtn.disabled = true;
        try {
          const res = await api('/blogs/' + encodeURIComponent(blogId) + '/follow', {
            method: followingBlog ? 'DELETE' : 'PUT'
          });
          paintFollow(payload(res));
          notice($('#interaction-status'), followingBlog ? 'Ahora sigues este blog.' : 'Dejaste de seguir este blog.', 'success');
        } catch (err) {
          notice($('#interaction-status'), err.message);
          followBtn.disabled = !currentUser();
        }
      };
    }
  }

  async function loadRelated(p) {
    const section = $('#related-section');
    const host = $('#related-posts');
    if (!section || !host) return;

    try {
      const currentId = idOf(p);
      const picked = [];
      const seen = new Set([currentId]);

      const addUnique = list => {
        for (const item of list) {
          const itemId = idOf(item);
          if (!itemId || seen.has(itemId)) continue;
          seen.add(itemId);
          picked.push(item);
          if (picked.length >= 3) break;
        }
      };

      if (p.categoryId?.slug) {
        const sameCat = items(await api('/posts?category=' + encodeURIComponent(p.categoryId.slug) + '&limit=4'));
        addUnique(sameCat);
      }
      if (picked.length < 3) {
        const recent = items(await api('/posts?limit=4'));
        addUnique(recent);
      }

      if (!picked.length) {
        section.hidden = true;
        return;
      }

      host.innerHTML =
        '<div class="row g-4">' +
        picked.map(item => {
          const href = 'post.html?slug=' + encodeURIComponent(item.slug);
          const img = postCoverUrl(item);
          const fallback = defaultCoverUrl(item);
          const authorName = item.authorId?.name || 'Autor';
          return (
            '<div class="col-12 col-md-4">' +
            '<article class="related-card">' +
            '<a class="related-card__media" href="' + href + '" aria-label="Leer ' + e(item.title) + '">' +
            '<img src="' + e(img) + '" data-fallback="' + e(fallback) + '" alt="" loading="lazy">' +
            '</a>' +
            '<div class="post-entry__cat">' + e(item.categoryId?.name || 'Publicación') + '</div>' +
            '<h3 class="related-card__title"><a href="' + href + '">' + e(item.title) + '</a></h3>' +
            '<div class="related-card__meta">' +
            avatarMarkup(item.authorId || authorName, 'xs') +
            '<span>' + e(authorName) + '</span>' +
            (item.readingMinutes ? '<span aria-hidden="true">·</span><span class="tabular-nums">' + e(item.readingMinutes) + ' min</span>' : '') +
            '</div>' +
            '</article>' +
            '</div>'
          );
        }).join('') +
        '</div>';

      host.querySelectorAll('img[data-fallback]').forEach(img => {
        img.addEventListener('error', () => {
          const fb = img.dataset.fallback;
          if (fb && !img.dataset.fallbackApplied && img.getAttribute('src') !== fb) {
            img.dataset.fallbackApplied = '1';
            img.src = fb;
            return;
          }
          img.closest('.related-card__media')?.remove();
        });
      });
      attachAvatarFallbacks(host);
      section.hidden = false;
    } catch {
      section.hidden = true;
    }
  }

  let tocObserver = null;

  function buildToc(heads) {
    const lateral = $('#article-toc');
    const plegable = $('#article-toc-mobile');
    if (tocObserver) {
      tocObserver.disconnect();
      tocObserver = null;
    }
    if (!lateral || !plegable) return;
    if (heads.length < 2) {
      lateral.hidden = true;
      plegable.hidden = true;
      return;
    }

    const list = heads.map(h =>
      '<li class="toc__item toc__item--' + h.tagName.toLowerCase() + '">' +
      '<a href="#' + e(h.id) + '" data-toc="' + e(h.id) + '">' + e(h.textContent) + '</a>' +
      '</li>'
    ).join('');
    lateral.querySelector('.toc__lista').innerHTML = list;
    plegable.querySelector('.toc__lista').innerHTML = list;
    lateral.hidden = false;
    plegable.hidden = false;

    if (!('IntersectionObserver' in window)) return;
    const links = [...document.querySelectorAll('[data-toc]')];
    tocObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        links.forEach(a => a.classList.toggle('is-active', a.dataset.toc === entry.target.id));
      });
    }, { rootMargin: '-90px 0px -65% 0px' });
    heads.forEach(h => tocObserver.observe(h));
  }

  function addCopyButtons(body) {
    body.querySelectorAll('pre.md-code').forEach(pre => {
      const wrap = document.createElement('div');
      wrap.className = 'md-code-wrap';
      pre.replaceWith(wrap);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'md-copy';
      btn.innerHTML = '<i class="bi bi-clipboard" aria-hidden="true"></i><span>Copiar</span>';
      btn.addEventListener('click', async () => {
        let label = 'Copiado';
        try {
          await navigator.clipboard.writeText(pre.textContent || '');
        } catch {
          label = 'No se pudo copiar';
        }
        btn.querySelector('span').textContent = label;
        setTimeout(() => { btn.querySelector('span').textContent = 'Copiar'; }, 2000);
      });

      wrap.append(pre, btn);
    });
  }

  function enhanceArticle() {
    const body = $('#article-content');
    buildToc([...body.querySelectorAll('h2[id], h3[id]')]);
    addCopyButtons(body);
  }

  async function load() {
    loading($('#article-load'));

    try {
      if (!slug) throw new Error('Falta la URL del artículo.');

      post = payload(await api('/posts/' + encodeURIComponent(slug))).post;
      await ready;

      const authorName = post.authorId?.name || 'Autor';
      const { minutes } = readingStats(post.content || '');

      $('#article-title').textContent = post.title;
      document.title = post.title + ' · Punto';
      const lead = $('#article-excerpt');
      if (lead) {
        lead.textContent = post.excerpt || '';
        lead.hidden = !post.excerpt;
      }
      const avatarHost = $('#article-author-avatar');
      if (avatarHost) {
        avatarHost.innerHTML = avatarMarkup(post.authorId || authorName, 'sm');
        attachAvatarFallbacks(avatarHost);
      }
      const views = post.viewsCount || 0;
      const viewsText = views === 1 ? '1 lectura' : views + ' lecturas';
      $('#article-meta').textContent = `${authorName} · ${date(post.publishedAt)} · ${minutes} min de lectura · ${viewsText}`;
      $('#article-category').textContent = post.categoryId?.name || 'Publicación';
      $('#article-content').innerHTML = renderMarkdown(post.content || '');
      enhanceArticle();

      const tagsHost = $('#article-tags');
      const tagList = post.tags || [];
      if (tagList.length) {
        tagsHost.innerHTML = tagList.map(t =>
          '<a class="topic-link" href="index.html?tag=' + encodeURIComponent(t) + '">#' + e(t) + '</a>'
        ).join('');
      } else {
        tagsHost.replaceChildren();
      }

      const url = postCoverUrl(post);
      const fallback = defaultCoverUrl(post);
      const cover = $('#article-cover');
      cover.hidden = !url;
      if (url) {
        cover.dataset.fallbackApplied = '';
        cover.onerror = () => {
          if (!cover.dataset.fallbackApplied && cover.getAttribute('src') !== fallback) {
            cover.dataset.fallbackApplied = '1';
            cover.src = fallback;
            return;
          }
          cover.hidden = true;
        };
        cover.src = url;
      }

      if (post.blogId?.slug) {
        $('#article-blog').href = 'blog.html?slug=' + encodeURIComponent(post.blogId.slug);
        $('#article-blog').textContent = post.blogId.name || 'Ver blog';
        $('#article-blog').hidden = false;
        $('#article-blog-sep').hidden = false;
      }

      $('#comment-form').hidden = !currentUser();
      $('#comment-login').hidden = !!currentUser();
      $('#comment-login a').href = 'auth.html?next=' + encodeURIComponent('post.html?slug=' + encodeURIComponent(slug));

      $('#article').hidden = false;
      $('#article-load').replaceChildren();
      renderAuthorCard(post);
      updateReadingProgress();
      reactions();
      loadBookmark();
      comments(1);
      loadRelated(post);
    } catch (err) {
      failure($('#article-load'), err, load);
    }
  }

  const shareBtn = $('#share-post');
  if (shareBtn) {
    shareBtn.onclick = async () => {
      const shareUrl = location.href;
      try {
        if (navigator.share && /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent)) {
          await navigator.share({ title: post?.title || document.title, url: shareUrl });
          return;
        }
        if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(shareUrl);
        } else {
          const temp = document.createElement('input');
          temp.value = shareUrl;
          document.body.append(temp);
          temp.select();
          document.execCommand('copy');
          temp.remove();
        }
        shareBtn.innerHTML = '<i class="bi bi-check2" aria-hidden="true"></i><span>Enlace copiado</span>';
        notice($('#interaction-status'), 'Enlace del artículo copiado al portapapeles.', 'success');
        setTimeout(() => {
          shareBtn.innerHTML = '<i class="bi bi-share" aria-hidden="true"></i><span>Compartir</span>';
        }, 2500);
      } catch {
        notice($('#interaction-status'), 'No se pudo copiar el enlace automáticamente. Cópialo desde la barra de dirección.', 'info');
      }
    };
  }

  const bookmarkBtn = $('#bookmark-post');
  if (bookmarkBtn) {
    bookmarkBtn.onclick = async () => {
      bookmarkBtn.disabled = true;
      try {
        const res = await api(bookmarkPath(), { method: saved ? 'DELETE' : 'PUT' });
        showBookmark(payload(res)?.saved);
        notice($('#interaction-status'), saved ? 'Artículo guardado en tu escritorio.' : 'Artículo quitado de guardados.', 'success');
      } catch (err) {
        notice($('#interaction-status'), err.message);
        bookmarkBtn.disabled = !currentUser();
      }
    };
  }

  $('#like').onclick = async () => {
    const b = $('#like');
    b.disabled = true;

    try {
      showReactions(payload(await api(
        reactionsPath() + (liked ? '/like' : ''),
        liked ? { method: 'DELETE' } : { method: 'PUT', body: { type: 'like' } }
      )));
      notice($('#interaction-status'), 'Reacción actualizada.', 'success');
    } catch (err) {
      notice($('#interaction-status'), err.message);
    } finally {
      b.disabled = !currentUser();
    }
  };

  $('#comment-form').onsubmit = ev => {
    ev.preventDefault();
    submit(ev.target, async values => {
      await api('/posts/' + encodeURIComponent(idOf(post)) + '/comments', {
        method: 'POST',
        body: values
      });
      ev.target.reset();
      await comments(1);
    }, 'Comentario publicado.');
  };

  $('#comments-list').onclick = async ev => {
    const editBtn = ev.target.closest('[data-edit]');
    if (editBtn) {
      const item = editBtn.closest('.comment-item');
      const bodyEl = item?.querySelector('.comment-body');
      if (!item || !bodyEl || item.querySelector('.comment-edit-form')) return;
      const original = bodyEl.textContent || '';
      const commentId = editBtn.dataset.edit;
      const actionsEl = item.querySelector('.comment-actions');
      if (actionsEl) actionsEl.hidden = true;
      bodyEl.hidden = true;

      const editForm = document.createElement('form');
      editForm.className = 'comment-edit-form';
      editForm.innerHTML =
        '<label class="visually-hidden" for="edit-c-' + e(commentId) + '">Editar comentario</label>' +
        '<textarea id="edit-c-' + e(commentId) + '" class="form-control" rows="3" required maxlength="1000"></textarea>' +
        '<div class="comment-actions mt-2">' +
        '<button type="submit" class="btn-guardar btn-sm">Guardar cambios</button>' +
        '<button type="button" class="filtro filtro--sm" data-cancel-edit>Cancelar</button>' +
        '</div>';
      const ta = editForm.querySelector('textarea');
      ta.value = original;
      item.append(editForm);
      ta.focus();

      const closeEdit = () => {
        editForm.remove();
        bodyEl.hidden = false;
        if (actionsEl) actionsEl.hidden = false;
      };

      editForm.querySelector('[data-cancel-edit]').onclick = closeEdit;
      ta.addEventListener('keydown', keyEv => {
        if (keyEv.key === 'Escape') {
          keyEv.preventDefault();
          closeEdit();
        } else if ((keyEv.ctrlKey || keyEv.metaKey) && keyEv.key === 'Enter') {
          keyEv.preventDefault();
          editForm.requestSubmit();
        }
      });

      editForm.onsubmit = async submitEv => {
        submitEv.preventDefault();
        const nextBody = ta.value.trim();
        if (!nextBody) return;
        const saveBtn = editForm.querySelector('button[type="submit"]');
        saveBtn.disabled = true;
        try {
          await api('/comments/' + encodeURIComponent(commentId), {
            method: 'PUT',
            body: { body: nextBody }
          });
          notice($('#interaction-status'), 'Comentario actualizado.', 'success');
          await comments(current);
        } catch (err) {
          notice($('#interaction-status'), err.message);
          saveBtn.disabled = false;
        }
      };
      return;
    }

    const b = ev.target.closest('[data-moderate]');
    if (!b || !await confirmAction('Ocultar comentario', 'El comentario dejará de mostrarse públicamente.')) return;

    b.disabled = true;
    try {
      await api('/comments/' + encodeURIComponent(b.dataset.moderate), { method: 'DELETE' });
      await comments(current);
    } catch (err) {
      notice($('#interaction-status'), err.message);
      b.disabled = false;
    }
  };

  document.addEventListener('session-expired', () => {
    $('#like').disabled = true;
    const bm = $('#bookmark-post');
    if (bm) bm.disabled = true;
    const af = $('#author-follow-btn');
    if (af) af.disabled = true;
    $('#comment-form').hidden = true;
    $('#comment-login').hidden = false;
  });

  load();
}

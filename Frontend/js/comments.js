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
          const canModerate = currentUser() && (
            currentUser().role === 'admin' ||
            [idOf(post.authorId), idOf(c.authorId)].includes(idOf(currentUser()))
          );
          return (
            '<article class="comment-item">' +
            '<div class="comment-head">' +
            '<div class="comment-author">' +
            avatarMarkup(c.authorId || authorName, 'sm') +
            '<strong>' + e(authorName) + '</strong>' +
            '</div>' +
            '<time class="footer-note">' + e(date(c.createdAt)) + '</time>' +
            '</div>' +
            '<p class="comment-body preserve">' + e(c.body) + '</p>' +
            (canModerate
              ? '<button type="button" class="enlace enlace--peligro" data-moderate="' + e(idOf(c)) + '">Ocultar comentario</button>'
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
  let liked = false;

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

  async function reactions() {
    try {
      showReactions(payload(await api(reactionsPath())));
    } catch (err) {
      notice($('#interaction-status'), err.message);
    }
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
      const avatarHost = $('#article-author-avatar');
      if (avatarHost) {
        avatarHost.innerHTML = avatarMarkup(post.authorId || authorName, 'sm');
        attachAvatarFallbacks(avatarHost);
      }
      $('#article-meta').textContent = `${authorName} · ${date(post.publishedAt)} · ${minutes} min de lectura`;
      $('#article-category').textContent = post.categoryId?.name || 'Publicación';
      $('#article-content').textContent = post.content || '';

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
      reactions();
      comments(1);
    } catch (err) {
      failure($('#article-load'), err, load);
    }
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
    $('#comment-form').hidden = true;
    $('#comment-login').hidden = false;
  });

  load();
}

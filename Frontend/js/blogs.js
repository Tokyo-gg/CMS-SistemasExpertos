import {
  api,
  $,
  payload,
  items,
  idOf,
  safeImageURL,
  escapeHTML as e,
  monogram,
  bindImagePicker,
  slugify,
  loading,
  failure,
  submit,
  notice,
  pager
} from './apiClient.js';
import { requireUser, setCurrentUser, ready, currentUser } from './auth.js';
import { cards } from './posts.js';

function bindOptionalImage(imgEl, rawUrl) {
  if (!imgEl) return;
  const url = safeImageURL(rawUrl);
  if (!url) {
    imgEl.hidden = true;
    imgEl.removeAttribute('src');
    return;
  }

  imgEl.onerror = () => {
    imgEl.hidden = true;
  };
  imgEl.onload = () => {
    imgEl.hidden = false;
  };
  imgEl.src = url;
}

function renderMark(el, rawUrl, name) {
  if (!el) return;
  const url = safeImageURL(rawUrl);
  const letter = monogram(name || 'P');
  if (!url) {
    el.innerHTML = '<span class="avatar__initial">' + e(letter) + '</span>';
    return;
  }
  el.innerHTML = '<img src="' + e(url) + '" alt="" data-monogram="' + e(letter) + '">';
  const img = el.querySelector('img');
  if (img) {
    img.addEventListener('error', () => {
      el.innerHTML = '<span class="avatar__initial">' + e(letter) + '</span>';
    }, { once: true });
  }
}

if (document.body.dataset.page === 'blog-settings') {
  (async () => {
    const user = await requireUser();
    if (!user) return;

    let blogId = null;
    let slugManuallyEdited = false;

    const form = $('#blog-form');
    const profile = $('#profile-form');
    const slugField = form.elements.slug;

    $('fieldset', form).disabled = true;

    const logoPicker = bindImagePicker({
      form,
      hiddenInput: $('#logoUrl'),
      urlInput: $('#logoUrl-input'),
      fileInput: $('#logoUrl-file'),
      uploadBtn: $('#logoUrl-upload'),
      clearBtn: $('#logoUrl-clear'),
      statusEl: $('#logoUrl-status'),
      preset: 'logo',
      onChange: syncPreview
    });

    const coverPicker = bindImagePicker({
      form,
      hiddenInput: $('#coverUrl'),
      urlInput: $('#coverUrl-input'),
      fileInput: $('#coverUrl-file'),
      uploadBtn: $('#coverUrl-upload'),
      clearBtn: $('#coverUrl-clear'),
      statusEl: $('#coverUrl-status'),
      preset: 'cover',
      onChange: syncPreview
    });

    const avatarPicker = bindImagePicker({
      form: profile,
      hiddenInput: $('#avatarUrl'),
      urlInput: $('#avatarUrl-input'),
      fileInput: $('#avatarUrl-file'),
      uploadBtn: $('#avatarUrl-upload'),
      clearBtn: $('#avatarUrl-clear'),
      statusEl: $('#avatarUrl-status'),
      preset: 'avatar',
      onChange: syncPreview
    });

    profile.elements.name.value = user.name || '';
    profile.elements.bio.value = user.bio || '';
    avatarPicker.setValue(user.avatarUrl || '');

    function syncPreview() {
      const blogName = form.elements.name.value.trim() || 'Nombre de tu blog';
      const blogSlug = slugField.value.trim() || 'tu-blog';
      const blogDesc = form.elements.description.value.trim() || 'La descripción aparecerá aquí.';
      const authorName = profile.elements.name.value.trim() || 'Tu nombre';
      const authorBio = profile.elements.bio.value.trim() || 'Tu biografía pública.';

      $('#preview-blog-name').textContent = blogName;
      $('#preview-blog-slug').textContent = 'punto / blog / ' + blogSlug;
      $('#preview-blog-desc').textContent = blogDesc;
      $('#preview-author-name').textContent = authorName;
      $('#preview-author-bio').textContent = authorBio;

      bindOptionalImage($('#preview-cover'), coverPicker.getValue());
      renderMark($('#preview-logo-mark'), logoPicker.getValue(), blogName);
      renderMark($('#preview-avatar-mark'), avatarPicker.getValue(), authorName);
    }

    form.elements.name.addEventListener('input', () => {
      if (!blogId && !slugField.readOnly && !slugManuallyEdited) {
        slugField.value = slugify(form.elements.name.value);
      }
      syncPreview();
    });

    slugField.addEventListener('input', () => {
      slugManuallyEdited = true;
      syncPreview();
    });

    form.addEventListener('input', syncPreview);
    profile.addEventListener('input', syncPreview);

    async function load() {
      try {
        let blog;
        try {
          blog = payload(await api('/me/blog'));
        } catch (error) {
          if (error.status !== 404) throw error;
        }

        if (blog) {
          blogId = idOf(blog);
          for (const key of ['name', 'description', 'slug']) {
            form.elements[key].value = blog[key] || '';
          }
          logoPicker.setValue(blog.logoUrl || '');
          coverPicker.setValue(blog.coverUrl || '');
          slugField.readOnly = true;
          $('#slug-help').textContent = 'La dirección queda fija después de crear el blog.';
          $('#view-blog').href = 'blog.html?slug=' + encodeURIComponent(blog.slug);
          $('#view-blog').hidden = false;
        }

        $('fieldset', form).disabled = false;
        $('#blog-load').replaceChildren();
        syncPreview();
      } catch (error) {
        failure($('#blog-load'), error, load);
      }
    }

    form.onsubmit = event => {
      event.preventDefault();
      submit(form, async values => {
        const blog = payload(await api(blogId ? '/blogs/' + encodeURIComponent(blogId) : '/blogs', {
          method: blogId ? 'PUT' : 'POST',
          body: values
        }));
        blogId = idOf(blog) || blogId;
        slugField.value = blog.slug;
        slugField.readOnly = true;
        logoPicker.setValue(blog.logoUrl || '');
        coverPicker.setValue(blog.coverUrl || '');
        $('#slug-help').textContent = 'La dirección queda fija después de crear el blog.';
        $('#view-blog').href = 'blog.html?slug=' + encodeURIComponent(blog.slug);
        $('#view-blog').hidden = false;
        syncPreview();
      });
    };

    profile.onsubmit = event => {
      event.preventDefault();
      submit(
        profile,
        async values => {
          const updated = payload(await api('/auth/me', { method: 'PUT', body: values }));
          setCurrentUser(updated);
          avatarPicker.setValue(updated.avatarUrl || '');
          syncPreview();
        },
        'Perfil actualizado.'
      );
    };

    syncPreview();
    load();
  })();
}

if (document.body.dataset.page === 'blog') {
  const slug = new URLSearchParams(location.search).get('slug');
  let activeBlogId = null;
  let isFollowing = false;

  function renderFollowBar({ followersCount, following, canFollow }) {
    const bar = $('#blog-follow-bar');
    const countEl = $('#blog-followers-count');
    const btn = $('#blog-follow-btn');
    if (!bar || !countEl || !btn) return;
    isFollowing = Boolean(following);
    const total = followersCount || 0;
    countEl.textContent = total === 1 ? '1 seguidor' : total + ' seguidores';
    bar.hidden = false;

    if (!canFollow) {
      btn.hidden = true;
      return;
    }
    btn.hidden = false;
    btn.textContent = isFollowing ? 'Siguiendo' : 'Seguir blog';
    btn.setAttribute('aria-pressed', String(isFollowing));
    btn.classList.toggle('is-active', isFollowing);
    btn.disabled = !currentUser();
  }

  async function initFollow(blog) {
    const blogId = idOf(blog);
    if (!blogId || activeBlogId === blogId) return;
    activeBlogId = blogId;
    await ready;
    const isOwner = currentUser() && idOf(blog.owner) === idOf(currentUser());
    try {
      const status = payload(await api('/blogs/' + encodeURIComponent(blogId) + '/follow'));
      renderFollowBar({ ...status, canFollow: !isOwner });
    } catch {
      renderFollowBar({ followersCount: blog.followersCount || 0, following: false, canFollow: false });
    }

    const btn = $('#blog-follow-btn');
    if (btn) {
      btn.onclick = async () => {
        btn.disabled = true;
        try {
          const res = await api('/blogs/' + encodeURIComponent(blogId) + '/follow', {
            method: isFollowing ? 'DELETE' : 'PUT'
          });
          renderFollowBar({ ...payload(res), canFollow: true });
          notice($('#page-status'), isFollowing ? 'Ahora sigues este blog.' : 'Dejaste de seguir este blog.', 'success');
        } catch (err) {
          notice($('#page-status'), err.message);
          btn.disabled = !currentUser();
        }
      };
    }
  }

  async function load(page = 1) {
    loading($('#blog-posts'));

    try {
      if (!slug) throw new Error('Falta la URL del blog. Abre un blog desde una publicación.');

      const blog = payload(await api('/blogs/' + encodeURIComponent(slug)));
      $('#blog-title').textContent = blog.name;
      document.title = blog.name + ' · Punto';

      $('#blog-description').textContent = blog.description || '';
      $('#blog-author').textContent = blog.owner?.name || 'Autor';
      $('#blog-bio').textContent = blog.owner?.bio || '';

      bindOptionalImage($('#blog-cover'), blog.coverUrl);
      bindOptionalImage($('#blog-logo'), blog.logoUrl);
      renderMark($('#blog-avatar-mark'), blog.owner?.avatarUrl, blog.owner?.name || 'Autor');
      initFollow(blog);

      const data = await api('/posts?blogId=' + encodeURIComponent(idOf(blog)) + '&page=' + page + '&limit=9');
      cards(items(data), $('#blog-posts'), { singleColumn: true });
      pager($('#pagination'), data, page, load);
    } catch (error) {
      failure($('#blog-posts'), error, () => load(page));
    }
  }

  load();
}

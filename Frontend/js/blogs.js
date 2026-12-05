import {
  api,
  $,
  payload,
  items,
  idOf,
  safeURL,
  slugify,
  loading,
  failure,
  submit,
  pager
} from './apiClient.js';
import { requireUser, setCurrentUser } from './auth.js';
import { cards } from './posts.js';

function bindOptionalImage(imgEl, rawUrl) {
  if (!imgEl) return;
  const url = safeURL(rawUrl);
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

    for (const key of ['name', 'bio', 'avatarUrl']) {
      profile.elements[key].value = user[key] || '';
    }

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

      bindOptionalImage($('#preview-cover'), form.elements.coverUrl.value.trim());
      bindOptionalImage($('#preview-logo'), form.elements.logoUrl.value.trim());
      bindOptionalImage($('#preview-avatar'), profile.elements.avatarUrl.value.trim());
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
          for (const key of ['name', 'description', 'slug', 'logoUrl', 'coverUrl']) {
            form.elements[key].value = blog[key] || '';
          }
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
      bindOptionalImage($('#blog-avatar'), blog.owner?.avatarUrl);

      const data = await api('/posts?blogId=' + encodeURIComponent(idOf(blog)) + '&page=' + page + '&limit=9');
      cards(items(data), $('#blog-posts'), { singleColumn: true });
      pager($('#pagination'), data, page, load);
    } catch (error) {
      failure($('#blog-posts'), error, () => load(page));
    }
  }

  load();
}

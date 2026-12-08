export const API_BASE = document.querySelector('meta[name="api-base"]').content.replace(/\/$/, '');

export const $ = (s, root = document) => root.querySelector(s);

export const escapeHTML = (value = '') =>
  String(value ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]));

export const idOf = x => x?._id ?? x?.id ?? '';

export const payload = x => x?.data ?? x;

export const items = x => {
  const d = payload(x);
  return Array.isArray(d) ? d : (d?.items ?? []);
};

export const date = x =>
  x && !Number.isNaN(Date.parse(x))
    ? new Intl.DateTimeFormat('es', { dateStyle: 'medium' }).format(new Date(x))
    : 'Sin fecha';

export function monogram(value = '') {
  const clean = String(value || '').trim();
  return clean ? clean[0].toUpperCase() : 'P';
}

export function slugify(value = '') {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100);
}

export function readingStats(text = '') {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean).length;
  const minutes = Math.max(1, Math.ceil(words / 200));
  return { words, minutes };
}

export function token() {
  try {
    return localStorage.getItem('punto_token');
  } catch {
    return null;
  }
}

export function saveToken(value) {
  try {
    if (value) {
      localStorage.setItem('punto_token', value);
    } else {
      localStorage.removeItem('punto_token');
    }
  } catch {
    if (value) {
      throw new Error('El navegador bloqueó el almacenamiento de la sesión. Habilítalo para iniciar sesión.');
    }
  }
}

export function safeURL(value) {
  if (!value) return '';
  try {
    const u = new URL(value, location.origin);
    return ['http:', 'https:'].includes(u.protocol) ? u.href : '';
  } catch {
    return '';
  }
}

const COVER_BY_CATEGORY = {
  tecnologia: 'assets/covers/tecnologia.jpg',
  programacion: 'assets/covers/programacion.jpg',
  diseno: 'assets/covers/diseno.jpg',
  educacion: 'assets/covers/educacion.jpg',
  'estilo-de-vida': 'assets/covers/estilo-de-vida.jpg'
};

const COVER_POOL = Object.values(COVER_BY_CATEGORY);

export function defaultCoverUrl(post) {
  const slug = post?.categoryId?.slug || '';
  if (COVER_BY_CATEGORY[slug]) return COVER_BY_CATEGORY[slug];
  const seed = String(post?.slug || post?.title || 'punto');
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return COVER_POOL[hash % COVER_POOL.length];
}

export function postCoverUrl(post) {
  return safeURL(post?.coverUrl) || defaultCoverUrl(post);
}

export async function api(path, { method = 'GET', body, signal, ...rest } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  const abort = () => controller.abort();

  signal?.addEventListener('abort', abort, { once: true });
  if (signal?.aborted) abort();

  try {
    const headers = { Accept: 'application/json', ...rest.headers };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (token()) headers.Authorization = 'Bearer ' + token();

    const response = await fetch(API_BASE + path, {
      ...rest,
      method,
      headers,
      credentials: 'same-origin',
      signal: controller.signal,
      body: body === undefined ? undefined : JSON.stringify(body)
    });

    const text = await response.text();
    let data = null;

    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      if (response.ok) throw new Error('La API devolvió una respuesta no válida.');
    }

    if (!response.ok) {
      const e = new Error(data?.message || ({
        400: 'Revisa los datos introducidos.',
        401: 'Inicia sesión para continuar.',
        403: 'No tienes permiso para esta acción.',
        404: 'No encontramos el recurso solicitado.',
        409: 'Los datos entran en conflicto con un registro existente.',
        429: 'Hay demasiadas solicitudes. Intenta más tarde.'
      })[response.status] || 'El servidor no pudo completar la solicitud.');

      e.status = response.status;
      e.fields = data?.errors;

      if (response.status === 401) {
        saveToken(null);
        document.dispatchEvent(new Event('session-expired'));
      }
      throw e;
    }

    return data;
  } catch (e) {
    if (e.name === 'AbortError') {
      throw new Error('La solicitud tardó demasiado. Vuelve a intentarlo.');
    }
    if (e instanceof TypeError) {
      throw new Error('No se pudo conectar con la API. Comprueba que el servidor esté disponible.');
    }
    throw e;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', abort);
  }
}

export function notice(el, message, type = 'danger') {
  el.replaceChildren();
  const box = document.createElement('div');
  box.className = 'alert alert-' + type;
  box.setAttribute('role', type === 'danger' ? 'alert' : 'status');
  box.textContent = message;
  el.append(box);
}

export function loading(el) {
  el.innerHTML =
    '<div class="state-box" role="status">' +
    '<span class="spinner-border spinner-border-sm" aria-hidden="true"></span>' +
    '<p>Cargando…</p>' +
    '</div>';
}

export function empty(el, message = 'Todavía no hay contenido para mostrar.') {
  el.innerHTML =
    '<div class="state-box">' +
    '<p>' + escapeHTML(message) + '</p>' +
    '</div>';
}

export function failure(el, e, retry) {
  el.replaceChildren();

  const banner = document.createElement('div');
  banner.className = 'alert alert-danger error-banner';
  banner.setAttribute('role', 'alert');

  const textWrap = document.createElement('span');
  textWrap.className = 'error-banner-text';
  textWrap.innerHTML = '<i class="bi bi-exclamation-triangle-fill" aria-hidden="true"></i>';

  const msg = document.createElement('span');
  msg.textContent = e?.message || 'Ocurrió un error al cargar los datos.';
  textWrap.append(msg);
  banner.append(textWrap);

  if (retry) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'filtro filtro--sm';
    b.textContent = 'Reintentar';
    b.onclick = retry;
    banner.append(b);
  }

  if (el.classList.contains('row')) {
    const col = document.createElement('div');
    col.className = 'col-12';
    col.append(banner);
    el.append(col);
  } else {
    el.append(banner);
  }
}

export async function submit(form, task, message = 'Cambios guardados.') {
  const status = $('[data-form-status]', form);
  if (!form.reportValidity()) return;
  if (form.dataset.submitting === 'true') return;

  const values = Object.fromEntries(new FormData(form));
  const controls = [...form.querySelectorAll('input,select,textarea,button')].map(el => [el, el.disabled]);

  form.dataset.submitting = 'true';
  controls.forEach(([el]) => { el.disabled = true; });
  notice(status, 'Guardando…', 'info');

  try {
    await task(values);
    notice(status, message, 'success');
  } catch (e) {
    notice(status, e.message);
    if (e.fields && typeof e.fields === 'object') {
      for (const [name, error] of Object.entries(e.fields)) {
        const field = form.elements.namedItem(name);
        if (field && 'setCustomValidity' in field) {
          field.setCustomValidity(String(error));
          field.addEventListener('input', () => field.setCustomValidity(''), { once: true });
        }
      }
    }
  } finally {
    controls.forEach(([el, disabled]) => { el.disabled = disabled; });
    delete form.dataset.submitting;
  }
}

export function confirmAction(title, message) {
  return new Promise(resolve => {
    const el = $('#confirm-modal');
    $('#confirm-title').textContent = title;
    $('#confirm-message').textContent = message;

    if (!window.bootstrap) {
      notice($('#page-status'), 'No se pudo cargar el diálogo. Recarga la página.');
      resolve(false);
      return;
    }

    let yes = false;
    let shown = false;
    const modal = bootstrap.Modal.getOrCreateInstance(el);
    const ok = $('#confirm-ok');

    el.addEventListener('shown.bs.modal', () => {
      shown = true;
      if (yes) modal.hide();
    }, { once: true });

    ok.onclick = () => {
      yes = true;
      if (shown) modal.hide();
    };

    el.addEventListener('hidden.bs.modal', () => {
      ok.onclick = null;
      resolve(yes);
    }, { once: true });

    modal.show();
  });
}

export function pager(el, data, page, onChange) {
  el.replaceChildren();
  const d = payload(data);
  const totalPages = Number(d?.pagination?.totalPages ?? 1);
  if (totalPages <= 1) return;

  const prev = document.createElement('button');
  prev.type = 'button';
  prev.className = 'filtro filtro--sm';
  prev.textContent = '← Anterior';
  prev.disabled = page <= 1;
  prev.onclick = () => onChange(page - 1);

  const info = document.createElement('span');
  info.className = 'pagination-info';
  info.textContent = `Página ${page} de ${totalPages}`;

  const next = document.createElement('button');
  next.type = 'button';
  next.className = 'filtro filtro--sm';
  next.textContent = 'Siguiente →';
  next.disabled = page >= totalPages;
  next.onclick = () => onChange(page + 1);

  el.append(prev, info, next);
}

const STATUS = {
  draft: ['borrador', 'borrador'],
  published: ['publicado', 'publicado'],
  archived: ['archivado', 'archivado'],
  active: ['activo', 'publicado'],
  inactive: ['inactivo', 'archivado'],
  visible: ['visible', 'publicado'],
  hidden: ['oculto', 'archivado']
};

export const statusBadge = s => {
  const [label, css] = STATUS[s] ?? [s || 'Sin estado', 'neutral'];
  return '<span class="status-tag status-' + css + '">' + escapeHTML(label) + '</span>';
};

export function query(values) {
  const p = new URLSearchParams();
  Object.entries(values).forEach(([k, v]) => {
    if (v !== '' && v != null) p.set(k, v);
  });
  return p.toString();
}

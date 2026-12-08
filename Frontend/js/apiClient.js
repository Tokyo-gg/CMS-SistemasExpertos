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

function formatInlineMarkdown(escapedText) {
  const tokens = [];
  const hold = html => {
    const idx = tokens.length;
    tokens.push(html);
    return '\u0000T' + idx + '\u0000';
  };

  let out = escapedText.replace(/`([^`\n]+)`/g, (_, code) =>
    hold('<code class="md-inline-code">' + code + '</code>')
  );

  out = out.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, rawHref) => {
    const decoded = rawHref
      .replace(/&amp;/g, '&')
      .replace(/&#39;/g, "'")
      .replace(/&quot;/g, '"');
    const url = safeURL(decoded);
    if (!url) return label;
    return hold(
      '<a href="' + escapeHTML(url) + '" target="_blank" rel="noopener noreferrer nofollow ugc">' + label + '</a>'
    );
  });

  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  out = out.replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, '$1<em>$2</em>');

  out = out.replace(/\u0000T(\d+)\u0000/g, (_, i) => tokens[Number(i)] || '');
  return out;
}

function headingId(text, used) {
  const base = 'sec-' + (slugify(text.replace(/[*`[\]()]/g, '')) || 'seccion');
  const count = used.get(base) || 0;
  used.set(base, count + 1);
  return count ? base + '-' + (count + 1) : base;
}

export function renderMarkdown(source = '') {
  const normalized = String(source || '').replace(/\u0000/g, '').replace(/\r\n?/g, '\n').trim();
  if (!normalized) return '';

  const lines = normalized.split('\n');
  const html = [];
  const usedIds = new Map();
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (!line.trim()) {
      i += 1;
      continue;
    }

    if (/^```/.test(line.trim())) {
      const codeLines = [];
      i += 1;
      while (i < lines.length && !/^```/.test(lines[i].trim())) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1;
      html.push('<pre class="md-code"><code>' + escapeHTML(codeLines.join('\n')) + '</code></pre>');
      continue;
    }

    if (/^(?:---+|\*\*\*+)$/.test(line.trim())) {
      html.push('<hr class="md-rule">');
      i += 1;
      continue;
    }

    const heading = line.match(/^(#{1,3})\s+(.+)$/);
    if (heading) {
      const level = heading[1].length >= 3 ? 'h3' : 'h2';
      const headingText = heading[2].trim();
      html.push('<' + level + ' id="' + headingId(headingText, usedIds) + '">' + formatInlineMarkdown(escapeHTML(headingText)) + '</' + level + '>');
      i += 1;
      continue;
    }

    if (/^>\s?/.test(line)) {
      const quoteLines = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) {
        quoteLines.push(formatInlineMarkdown(escapeHTML(lines[i].replace(/^>\s?/, ''))));
        i += 1;
      }
      html.push('<blockquote class="md-quote"><p>' + quoteLines.join('<br>') + '</p></blockquote>');
      continue;
    }

    if (/^[-*]\s+/.test(line)) {
      const listItems = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i])) {
        listItems.push('<li>' + formatInlineMarkdown(escapeHTML(lines[i].replace(/^[-*]\s+/, ''))) + '</li>');
        i += 1;
      }
      html.push('<ul class="md-list">' + listItems.join('') + '</ul>');
      continue;
    }

    if (/^\d+\.\s+/.test(line)) {
      const listItems = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i])) {
        listItems.push('<li>' + formatInlineMarkdown(escapeHTML(lines[i].replace(/^\d+\.\s+/, ''))) + '</li>');
        i += 1;
      }
      html.push('<ol class="md-list">' + listItems.join('') + '</ol>');
      continue;
    }

    const paraLines = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^```/.test(lines[i].trim()) &&
      !/^(?:---+|\*\*\*+)$/.test(lines[i].trim()) &&
      !/^#{1,3}\s+/.test(lines[i]) &&
      !/^>\s?/.test(lines[i]) &&
      !/^[-*]\s+/.test(lines[i]) &&
      !/^\d+\.\s+/.test(lines[i])
    ) {
      paraLines.push(formatInlineMarkdown(escapeHTML(lines[i])));
      i += 1;
    }
    html.push('<p>' + paraLines.join('<br>') + '</p>');
  }

  return html.join('');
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

const DATA_IMAGE_RE = /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/;

export function safeURL(value) {
  if (!value) return '';
  try {
    const u = new URL(value, location.origin);
    return ['http:', 'https:'].includes(u.protocol) ? u.href : '';
  } catch {
    return '';
  }
}

export function safeImageURL(value) {
  if (!value || typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('data:')) {
    return trimmed.length <= 260000 && DATA_IMAGE_RE.test(trimmed) ? trimmed : '';
  }
  return safeURL(trimmed);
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
  return safeImageURL(post?.coverUrl) || defaultCoverUrl(post);
}

export function avatarMarkup(person, size = 'sm') {
  const name = typeof person === 'string' ? person : (person?.name || 'Usuario');
  const url = typeof person === 'object' ? safeImageURL(person?.avatarUrl) : '';
  const letter = monogram(name);
  return (
    '<span class="avatar avatar--' + escapeHTML(size) + '" aria-hidden="true">' +
    (url
      ? '<img src="' + escapeHTML(url) + '" alt="" loading="lazy" data-monogram="' + escapeHTML(letter) + '">'
      : '<span class="avatar__initial">' + escapeHTML(letter) + '</span>') +
    '</span>'
  );
}

export function attachAvatarFallbacks(root = document) {
  root.querySelectorAll('.avatar img[data-monogram]').forEach(img => {
    if (img.dataset.fallbackBound) return;
    img.dataset.fallbackBound = '1';
    img.addEventListener('error', () => {
      const wrap = img.parentElement;
      if (wrap) {
        wrap.innerHTML = '<span class="avatar__initial">' + escapeHTML(img.dataset.monogram || 'P') + '</span>';
      }
    }, { once: true });
  });
}

const IMAGE_PRESETS = {
  avatar: { square: true, maxW: 256, maxH: 256, maxChars: 68000 },
  logo: { square: true, maxW: 256, maxH: 256, maxChars: 68000 },
  cover: { square: false, maxW: 1200, maxH: 750, maxChars: 250000 }
};

export async function compressImageFile(file, presetName = 'avatar') {
  const allowed = ['image/jpeg', 'image/png', 'image/webp'];
  if (!file || !allowed.includes(file.type)) {
    throw new Error('Selecciona una imagen JPG, PNG o WebP.');
  }
  if (file.size > 6 * 1024 * 1024) {
    throw new Error('La imagen supera los 6 MB permitidos.');
  }

  const cfg = IMAGE_PRESETS[presetName] || IMAGE_PRESETS.avatar;
  const rawDataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('No se pudo leer el archivo de imagen.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('No se pudo leer el archivo de imagen.'));
    el.src = rawDataUrl;
  });

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  let sw = img.naturalWidth || img.width;
  let sh = img.naturalHeight || img.height;
  let sx = 0;
  let sy = 0;

  if (cfg.square) {
    const side = Math.min(sw, sh);
    sx = Math.floor((sw - side) / 2);
    sy = Math.floor((sh - side) / 2);
    sw = side;
    sh = side;
    const target = Math.min(side, cfg.maxW);
    canvas.width = target;
    canvas.height = target;
  } else {
    const ratio = Math.min(1, cfg.maxW / sw, cfg.maxH / sh);
    canvas.width = Math.max(1, Math.round(sw * ratio));
    canvas.height = Math.max(1, Math.round(sh * ratio));
  }

  ctx.fillStyle = '#faf8f5';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);

  const formats = ['image/webp', 'image/jpeg'];
  const qualities = [0.84, 0.72, 0.6, 0.48];
  const scales = cfg.square ? [1, 0.75] : [1, 0.75, 0.55];
  let best = '';

  for (const scale of scales) {
    if (scale < 1) {
      const nextW = Math.max(64, Math.round(canvas.width * scale));
      const nextH = Math.max(64, Math.round(canvas.height * scale));
      canvas.width = nextW;
      canvas.height = nextH;
      ctx.fillStyle = '#faf8f5';
      ctx.fillRect(0, 0, nextW, nextH);
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, nextW, nextH);
    }

    for (const mime of formats) {
      for (const q of qualities) {
        const candidate = canvas.toDataURL(mime, q);
        if (!candidate.startsWith('data:' + mime + ';base64,')) break;
        if (candidate.length <= cfg.maxChars) {
          best = candidate;
          break;
        }
      }
      if (best) break;
    }
    if (best) break;
  }

  if (!best) {
    throw new Error('La imagen sigue siendo demasiado pesada tras optimizarla. Prueba con otra.');
  }

  const kb = Math.max(1, Math.round((best.length * 0.75) / 1024));
  return { dataUrl: best, kb };
}

export function bindImagePicker({
  form,
  hiddenInput,
  urlInput,
  fileInput,
  uploadBtn,
  clearBtn,
  statusEl,
  preset = 'avatar',
  onChange
}) {
  const defaultPlaceholder = urlInput.getAttribute('placeholder') || 'https://…';

  function notify(val) {
    if (typeof onChange === 'function') onChange(val);
  }

  function setStatus(text, isError = false) {
    if (!statusEl) return;
    statusEl.textContent = text || '';
    statusEl.classList.toggle('is-error', Boolean(isError));
  }

  function syncButtons(val) {
    if (clearBtn) clearBtn.hidden = !val;
  }

  function setValue(raw = '', label = '') {
    const val = String(raw || '').trim();
    hiddenInput.value = val;
    if (val.startsWith('data:')) {
      urlInput.value = '';
      urlInput.placeholder = 'Imagen subida desde tu equipo (o pega otra URL)';
      setStatus(label || 'Imagen lista desde tu equipo');
    } else {
      urlInput.value = val;
      urlInput.placeholder = defaultPlaceholder;
      setStatus(label);
    }
    syncButtons(val);
    notify(val);
  }

  urlInput.addEventListener('input', () => {
    const val = urlInput.value.trim();
    if (val) {
      hiddenInput.value = val;
      setStatus('');
    } else if (!hiddenInput.value.startsWith('data:')) {
      hiddenInput.value = '';
      setStatus('');
    }
    syncButtons(hiddenInput.value);
    notify(hiddenInput.value);
  });

  uploadBtn.addEventListener('click', () => {
    fileInput.value = '';
    fileInput.click();
  });

  fileInput.addEventListener('change', async () => {
    const file = fileInput.files?.[0];
    if (!file) return;
    uploadBtn.disabled = true;
    setStatus('Optimizando imagen…');
    try {
      const { dataUrl, kb } = await compressImageFile(file, preset);
      setValue(dataUrl, 'Imagen cargada (' + kb + ' KB). Guarda para aplicar.');
      form.dispatchEvent(new Event('input', { bubbles: true }));
    } catch (err) {
      setStatus(err.message, true);
    } finally {
      uploadBtn.disabled = false;
      fileInput.value = '';
    }
  });

  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      setValue('', 'Imagen quitada. Guarda para aplicar.');
      form.dispatchEvent(new Event('input', { bubbles: true }));
    });
  }

  syncButtons(hiddenInput.value);

  return {
    setValue,
    getValue: () => hiddenInput.value
  };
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

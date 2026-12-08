import {
  api,
  payload,
  $,
  saveToken,
  submit,
  notice,
  escapeHTML,
  avatarMarkup,
  attachAvatarFallbacks,
  failure
} from './apiClient.js';

let user = null;
let sessionError = null;

export const currentUser = () => user;

export function setCurrentUser(profile) {
  user = profile;
  nav();
}

function renderRestricted(title, message, href, ctaLabel) {
  const host = $('#page-status');
  host.innerHTML =
    '<section class="restricted-box" role="status">' +
    '<h2>' + escapeHTML(title) + '</h2>' +
    '<p>' + escapeHTML(message) + '</p>' +
    '<a class="btn-guardar" href="' + escapeHTML(href) + '">' + escapeHTML(ctaLabel) + '</a>' +
    '</section>';
}

function nav() {
  const auth = $('#nav-account');
  const roles = $('#nav-private');

  if (!user) {
    auth.innerHTML =
      '<a class="enlace" href="auth.html">Iniciar sesión</a>' +
      '<a class="btn-guardar btn-sm" href="auth.html#register">Crear cuenta</a>';
    roles.hidden = true;
    return;
  }

  const isAdmin = user.role === 'admin';
  roles.hidden = false;
  roles.querySelectorAll('a:not(#admin-link)').forEach(a => { a.hidden = isAdmin; });

  const profileHref = isAdmin ? 'admin.html' : 'blog-settings.html';
  auth.innerHTML =
    '<a class="nav-user" href="' + profileHref + '">' +
    avatarMarkup(user, 'xs') +
    '<span class="user-name">' + escapeHTML(user.name) + '</span>' +
    '</a>' +
    '<button type="button" class="filtro filtro--sm" id="logout">Salir</button>';
  attachAvatarFallbacks(auth);

  $('#admin-link').hidden = !isAdmin;

  $('#logout').onclick = () => {
    try {
      saveToken(null);
      user = null;
      location.assign('index.html');
    } catch (e) {
      notice($('#page-status'), e.message);
    }
  };
}

export const ready = (async () => {
  try {
    user = payload(await api('/auth/me'));
  } catch (e) {
    if (e.status !== 401) {
      sessionError = e;
      const info = $('#session-info');
      if (info) info.textContent = 'No se pudo comprobar la sesión.';
    }
  }
  nav();
  return user;
})();

document.addEventListener('session-expired', () => {
  user = null;
  nav();
  const area = $('#protected');
  if (area) {
    area.hidden = true;
    renderRestricted(
      'Tu sesión finalizó',
      'Vuelve a iniciar sesión para continuar trabajando en tu cuenta.',
      'auth.html',
      'Iniciar sesión'
    );
  }
});

window.addEventListener('storage', e => {
  if (e.key === 'punto_token') location.reload();
});

export async function requireUser(admin = false) {
  await ready;

  if (sessionError) {
    failure(
      $('#page-status'),
      new Error('No se pudo comprobar tu sesión. Comprueba la conexión e intenta de nuevo.'),
      () => location.reload()
    );
    return null;
  }

  if (!user) {
    const area = $('#protected');
    if (area) area.hidden = true;

    const next = encodeURIComponent(location.pathname.split('/').pop() + location.search);
    renderRestricted(
      'Inicia sesión para continuar',
      'Esta sección forma parte del espacio privado de autor y requiere una sesión activa.',
      'auth.html?next=' + next,
      'Iniciar sesión'
    );
    return null;
  }

  if (admin && user.role !== 'admin') {
    const area = $('#protected');
    if (area) area.hidden = true;

    renderRestricted(
      'Acceso restringido',
      'Esta sección está reservada para administradores de la plataforma.',
      'dashboard.html',
      'Volver a mi escritorio'
    );
    return null;
  }

  if (!admin && user.role === 'admin') {
    const area = $('#protected');
    if (area) area.hidden = true;

    renderRestricted(
      'Cuenta de administrador',
      'Las cuentas de administración moderan la comunidad desde el panel administrativo.',
      'admin.html',
      'Ir a administración'
    );
    return null;
  }

  $('#protected').hidden = false;
  return user;
}

function destination() {
  if (user?.role === 'admin') return 'admin.html';
  const next = new URLSearchParams(location.search).get('next');
  if (next && /^(dashboard|my-posts|blog-settings|editor|post|admin)\.html(\?[^#]*)?$/.test(next)) {
    return next;
  }
  return 'dashboard.html';
}

if (document.body.dataset.page === 'auth') {
  const choose = () => {
    const reg = location.hash === '#register';
    $('#login-form').hidden = reg;
    $('#register-form').hidden = !reg;
    $('#login-tab').classList.toggle('is-active', !reg);
    $('#register-tab').classList.toggle('is-active', reg);
    $('#login-tab').classList.toggle('active', !reg);
    $('#register-tab').classList.toggle('active', reg);
    $('#login-tab').setAttribute('aria-current', reg ? 'false' : 'page');
    $('#register-tab').setAttribute('aria-current', reg ? 'page' : 'false');
  };

  window.addEventListener('hashchange', choose);
  choose();

  document.addEventListener('click', ev => {
    const toggle = ev.target.closest('.password-toggle');
    if (!toggle) return;
    const input = toggle.parentElement.querySelector('input');
    const visible = input.type === 'password';
    input.type = visible ? 'text' : 'password';
    toggle.setAttribute('aria-pressed', String(visible));
    toggle.setAttribute('aria-label', visible ? 'Ocultar contraseña' : 'Mostrar contraseña');
    toggle.querySelector('i').className = 'bi ' + (visible ? 'bi-eye-slash' : 'bi-eye');
  });

  $('#login-form').addEventListener('submit', e => {
    e.preventDefault();
    submit(e.target, async values => {
      await ready;
      const data = payload(await api('/auth/login', { method: 'POST', body: values }));
      if (data?.token) saveToken(data.token);
      user = payload(await api('/auth/me'));
      location.assign(destination());
    }, 'Sesión iniciada.');
  });

  $('#register-form').addEventListener('submit', e => {
    e.preventDefault();
    submit(e.target, async values => {
      await api('/auth/register', { method: 'POST', body: values });
      location.hash = 'login';
      notice($('[data-form-status]', $('#login-form')), 'Cuenta creada. Ya puedes iniciar sesión.', 'success');
    }, 'Cuenta creada.');
  });
}

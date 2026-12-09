import {
  api,
  $,
  payload,
  items,
  idOf,
  escapeHTML as e,
  loading,
  empty,
  failure,
  notice,
  submit,
  pager,
  confirmAction,
  query,
  statusBadge
} from './apiClient.js';
import { requireUser } from './auth.js';

(async () => {
  if (!await requireUser(true)) return;

  let resource = 'users';
  let page = 1;
  let revision = 0;

  const labels = {
    users: 'Usuarios',
    blogs: 'Blogs',
    categories: 'Categorías',
    posts: 'Publicaciones',
    comments: 'Comentarios'
  };

  const moderation = {
    users: ['inactive', 'active', 'Desactivar', 'Activar'],
    blogs: ['inactive', 'active', 'Desactivar', 'Activar'],
    categories: ['inactive', 'active', 'Desactivar', 'Activar'],
    posts: ['archived', 'draft', 'Ocultar', 'Restaurar borrador'],
    comments: ['hidden', 'visible', 'Ocultar', 'Mostrar']
  };

  function actions(kind, x) {
    if (kind === 'users' && x.role === 'admin') {
      return '<span class="footer-note">Administrador</span>';
    }
    const [off, , offLabel, onLabel] = moderation[kind];
    const removed = x.status === off;
    const button = (action, label, cls) =>
      '<button type="button" class="' + cls + '" data-id="' + e(idOf(x)) + '" data-action="' + action + '">' + label + '</button>';

    return (
      '<div class="table-actions">' +
      button(removed ? 'enable' : 'disable', removed ? onLabel : offLabel, removed ? 'filtro filtro--sm' : 'filtro filtro--sm filtro--peligro') +
      (kind === 'categories' ? button('edit', 'Editar', 'filtro filtro--sm') : '') +
      '</div>'
    );
  }

  const detail = x => x.email || x.slug || x.authorId?.name || '';

  async function load(p = 1) {
    page = p;
    const rev = ++revision;
    const kind = resource;

    $('#pagination').replaceChildren();
    loading($('#admin-results'));
    $('#resource-title').textContent = labels[resource];
    $('#category-form').hidden = resource !== 'categories';

    try {
      const d = await api('/admin/' + resource + '?' + query({
        page: p,
        limit: 10,
        q: $('#admin-search').value
      }));
      if (rev !== revision) return;

      const list = payload(d).categories ?? items(d);
      if (!list.length) {
        empty($('#admin-results'), 'No hay registros que coincidan con tu búsqueda.');
      } else {
        $('#admin-results').innerHTML =
          '<div class="editorial-table-wrap"><div class="table-responsive"><table class="table">' +
          '<caption class="visually-hidden">' + labels[resource] + '</caption>' +
          '<thead><tr><th>Registro</th><th>Estado</th><th>Acciones</th></tr></thead>' +
          '<tbody>' +
          list.map(x =>
            '<tr>' +
            '<td><strong>' + e(x.name || x.title || x.body || x.username) + '</strong>' +
            (detail(x) ? '<div class="table-subline">' + e(detail(x)) + '</div>' : '') +
            '</td>' +
            '<td>' + statusBadge(x.status) + '</td>' +
            '<td>' + actions(kind, x) + '</td>' +
            '</tr>'
          ).join('') +
          '</tbody></table></div></div>';
      }

      $('#admin-results').onclick = async ev => {
        const b = ev.target.closest('[data-id]');
        if (!b) return;

        const x = list.find(item => String(idOf(item)) === b.dataset.id);
        if (b.dataset.action === 'edit') {
          for (const key of ['name', 'slug', 'description']) {
            $('#category-form').elements[key].value = x[key] || '';
          }
          $('#category-form').dataset.id = b.dataset.id;
          $('#category-form').elements.name.focus();
          return;
        }

        const enable = b.dataset.action === 'enable';
        if (!await confirmAction('Confirmar acción', enable ? 'Se restaurará este registro.' : 'Se retirará este registro de las vistas públicas.')) return;

        b.disabled = true;
        try {
          const status = moderation[kind][enable ? 1 : 0];
          await api('/admin/' + kind + '/' + encodeURIComponent(b.dataset.id) + (kind === 'categories' ? '' : '/status'), {
            method: kind === 'categories' ? 'PUT' : 'PATCH',
            body: { status }
          });
          notice($('#page-status'), 'Registro actualizado.', 'success');
          await load(page);
        } catch (err) {
          notice($('#page-status'), err.message);
          b.disabled = false;
        }
      };

      pager($('#pagination'), d, p, load);
    } catch (err) {
      if (rev === revision) failure($('#admin-results'), err, () => load(page));
    }
  }

  $('#admin-tabs').onclick = ev => {
    const b = ev.target.closest('[data-resource]');
    if (!b) return;

    resource = b.dataset.resource;
    $('#admin-tabs').querySelectorAll('button').forEach(x => {
      x.classList.toggle('is-active', x === b);
      x.setAttribute('aria-pressed', String(x === b));
    });
    load(1);
  };

  $('#admin-filter').onsubmit = ev => {
    ev.preventDefault();
    load(1);
  };

  $('#category-form').onsubmit = ev => {
    ev.preventDefault();
    const f = ev.target;
    submit(f, async values => {
      await api('/admin/categories' + (f.dataset.id ? '/' + encodeURIComponent(f.dataset.id) : ''), {
        method: f.dataset.id ? 'PUT' : 'POST',
        body: values
      });
      f.reset();
      delete f.dataset.id;
      await load(1);
    });
  };

  $('#category-form').onreset = () => {
    delete $('#category-form').dataset.id;
  };

  async function stats() {
    loading($('#admin-metrics'));
    try {
      const d = payload(await api('/admin/stats'));
      $('#admin-metrics').innerHTML =
        '<div class="kpi-strip kpi-strip-3">' +
        ['users', 'blogs', 'posts'].map(k =>
          '<div class="kpi-cell">' +
          '<span class="kpi-label">' + labels[k] + '</span>' +
          '<strong class="kpi-value">' + e(d[k] ?? 0) + '</strong>' +
          '</div>'
        ).join('') +
        '</div>';
    } catch (err) {
      failure($('#admin-metrics'), err, stats);
    }
  }

  stats();
  load(1);
})();

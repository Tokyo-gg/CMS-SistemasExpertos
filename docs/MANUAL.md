# Manual de usuario y guion de demostración

## Manual breve de usuario

### 1. Visitante

- Abre `http://localhost:3000` para ver los artículos publicados más recientes.
- Usa la barra superior para buscar por palabras clave (filtra mientras escribes), elegir una categoría o abrir **Más filtros** para filtrar por autor o etiqueta.
- Haz clic en cualquier artículo para leerlo completo con formato editorial, barra de progreso de lectura, tarjeta del autor, botón para compartir enlace, comentarios y artículos relacionados.
- Puedes alternar entre modo claro y oscuro con el botón de sol/luna en la barra superior.

### 2. Autor

- Regístrate en **Crear cuenta** (`auth.html#register`) e inicia sesión.
- Entra a **Mi blog** (`blog-settings.html`) para crear tu espacio (nombre, slug único, descripción y logo/portada por URL o subiendo imagen desde tu equipo) y actualizar tu perfil público con fotografía de autor.
- Desde **Escritorio** (`dashboard.html`) o **Publicaciones** (`my-posts.html`), haz clic en **Escribir artículo** para abrir el editor (`editor.html`), donde cuentas con barra de formato Markdown ligero, pestaña de **Vista previa** en vivo y carga directa de imagen de portada.
- Guarda avances con **Guardar borrador** (solo tú los ves) y publica cuando tengas título, categoría y al menos 50 caracteres con **Publicar artículo**.
- Puedes despublicar desde el editor o archivar desde **Publicaciones** (con confirmación).
- En los artículos publicados puedes dar **Me gusta**, **Guardar** para leer después (disponible en tu **Escritorio**), **Seguir** blogs de otros autores (con pestaña **Siguiendo** en Explorar), comentar, **editar tus propios comentarios** y ocultar comentarios en tus artículos.

### 3. Administrador

- Inicia sesión con la cuenta administradora definida en `backend/.env` (redirige directo a `admin.html`).
- Consulta métricas generales de usuarios, blogs y publicaciones.
- Cambia entre las pestañas **Usuarios**, **Blogs**, **Categorías**, **Publicaciones** y **Comentarios** para buscar registros, activar/desactivar cuentas o blogs, crear/editar categorías y ocultar artículos o comentarios.

---

## Guion paso a paso para grabar el video de demostración

Antes de grabar: ejecuta `npm run seed` y `npm run dev` dentro de `backend/` y abre `http://localhost:3000` en el navegador.

1. **Exploración pública (Visitante):** en la portada (`index.html`), muestra los artículos publicados de distintos autores, escribe una palabra en el buscador (ej. `MongoDB`) y filtra por una categoría (ej. `Diseño`). Limpia filtros.
2. **Registro e inicio de sesión:** entra a **Crear cuenta**, registra un usuario nuevo (ej. `Carlos Méndez`, `carlos_m`, `carlos@correo.com`) y luego inicia sesión con esa cuenta.
3. **Configurar blog:** ve a **Mi blog**, escribe nombre del blog, descripción y guarda. Muestra que aparece la vista previa y el enlace **Ver blog público**.
4. **Crear borrador:** entra a **Escribir artículo**, llena título, categoría y un contenido breve, y pulsa **Guardar borrador**. Verifica que el estado queda en `borrador`.
5. **Demostrar privacidad del borrador:** abre **Explorar** (o una ventana de incógnito) y el blog público del autor; señala que el borrador **no aparece públicamente**, pero sí está en **Escritorio / Publicaciones**.
6. **Editar y publicar:** vuelve al borrador desde **Publicaciones**, completa el texto (más de 50 caracteres) y pulsa **Publicar artículo**.
7. **Lectura pública:** desde **Explorar**, abre el artículo recién publicado y entra también al enlace del blog del autor.
8. **Comentarios y reacciones:** deja un comentario y haz clic en **Me gusta** (muestra que el contador sube a 1 y que al volver a pulsar alterna sin duplicar).
9. **Moderar comentario o editar publicación:** como autor del artículo, pulsa **Ocultar comentario** (confirmando en el modal) o edita el texto desde el editor y guarda.
10. **Demostrar control de propiedad (403):** abre DevTools -> Consola (o Postman) con sesión de Carlos e intenta enviar un `PUT /api/posts/<id-de-un-post-de-sofia>` para mostrar que el servidor responde **`403 Forbidden`** y no modifica contenido ajeno.
11. **Panel de administración:** cierra sesión, entra con la cuenta de administrador (`ADMIN_EMAIL` / `ADMIN_PASSWORD`), muestra métricas, crea o edita una categoría, entra a la pestaña **Publicaciones**, oculta el artículo recién creado y vuelve a **Explorar** para comprobar que ya no es visible públicamente.


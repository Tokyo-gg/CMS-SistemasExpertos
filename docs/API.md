# Documentación de la API REST

Base URL local: `http://localhost:3000/api`

Para rutas protegidas se envía el token JWT en la cabecera:

```http
Authorization: Bearer <token>
```

## Códigos HTTP utilizados

| Código | Significado en la API |
|---|---|
| `200` | Consulta o actualización correcta. |
| `201` | Recurso creado (usuario, blog, borrador, comentario, categoría). |
| `400` | Datos faltantes o inválidos (ej. publicar con menos de 50 caracteres). |
| `401` | Token ausente, inválido o credenciales incorrectas. |
| `403` | Usuario autenticado sin rol o sin propiedad sobre el recurso. |
| `404` | Recurso inexistente o no visible públicamente (borrador/archivado). |
| `409` | Conflicto de unicidad (correo, username, slug, categoría duplicada o editar archivado). |
| `500` | Error interno del servidor (sin exponer stack traces). |

## 1. Salud y categorías públicas

- `GET /api/health` (Público) -> `200 { "status": "ok" }` o `503 { "status": "database_unavailable" }`.
- `GET /api/categories` (Público) -> lista de categorías activas.

## 2. Autenticación y perfil (`/api/auth`)

| Método y ruta | Acceso | Body / Notas |
|---|---|---|
| `POST /api/auth/register` | Público | `{ name, username, email, password }` -> `201` / `409` |
| `POST /api/auth/login` | Público | `{ email, password }` -> `200` con `{ user, token }` / `401` |
| `GET /api/auth/me` | Autenticado | Devuelve perfil del usuario actual sin `passwordHash` |
| `PUT /api/auth/me` | Autenticado | `{ name, bio, avatarUrl }` -> actualiza perfil público (`avatarUrl` admite URL `http/https` hasta 2048 caracteres o imagen `data:image/(jpeg\|png\|webp)` hasta 70 KB en base64) |

Ejemplo de `POST /api/auth/login`:

```json
{
  "email": "sofia@punto.local",
  "password": "AutorPunto123!"
}
```

Respuesta `200`:

```json
{
  "success": true,
  "data": {
    "user": {
      "_id": "67a1...",
      "name": "Sofía Reyes",
      "username": "sofia_reyes",
      "email": "sofia@punto.local",
      "role": "author",
      "status": "active"
    },
    "token": "eyJhbGciOi..."
  },
  "message": "Inicio de sesión exitoso"
}
```

## 3. Blogs (`/api/blogs` y `/api/me/blog`)

| Método y ruta | Acceso | Body / Notas |
|---|---|---|
| `GET /api/blogs` | Público | Lista de blogs activos con su autor, `postsCount` y `followersCount`. Query: `limit` (default 6, máx. 24) |
| `GET /api/blogs/:slug` | Público | Info del blog activo, su autor, `followersCount` y `stats` (`postsCount`, `followersCount`, `likesCount`, `viewsCount`) y `categories` (`name`, `slug`, `count` de sus artículos publicados); `404` si no existe o está inactivo |
| `GET /api/blogs/:slug/rss.xml` | Público | Feed RSS 2.0 (`application/rss+xml`) con los últimos 20 artículos publicados del blog activo |
| `GET /api/blogs/:id/follow` | Público / Auth | Devuelve `{ followersCount, following }` del blog activo |
| `PUT /api/blogs/:id/follow` | Autenticado | Sigue un blog activo de forma idempotente (`400` si es el blog propio) |
| `DELETE /api/blogs/:id/follow` | Autenticado | Deja de seguir un blog activo |
| `GET /api/me/blog` | Autenticado | Blog del usuario actual (`404` si aún no crea uno) |
| `POST /api/blogs` | Autor | `{ name, slug, description, logoUrl, coverUrl }` -> `201` / `409` (`logoUrl` hasta 70 KB y `coverUrl` hasta 260 KB en base64, o URL `http/https`) |
| `PUT /api/blogs/:id` | Propietario | `{ name, description, logoUrl, coverUrl }` -> `200` / `403` |

## 4. Publicaciones (`/api/posts` y `/api/me`)

| Método y ruta | Acceso | Parámetros / Body |
|---|---|---|
| `GET /api/posts` | Público / Auth | Query: `q`, `category` (slug), `tag`, `author` (username), `blogId`, `following` (`true` para filtrar por blogs seguidos), `sort` (`recent` \| `popular` \| `discussed` \| `views` \| `oldest`), `page`, `limit`. Cada ítem incluye `viewsCount`, `readingMinutes`, `likesCount` y `commentsCount` |
| `GET /api/posts/:slug` | Público | Detalle completo solo si está `published` y su autor/blog/categoría están activos; incrementa `viewsCount` |
| `GET /api/me/stats` | Autor | Conteo `{ posts, drafts, views, comments, reactions }` |
| `GET /api/me/bookmarks` | Autenticado | Lista paginada de artículos guardados para leer después |
| `GET /api/me/posts` | Autor | Query: `status` (`borrador`/`publicado`/`archivado` o en inglés), `q`, `page`, `limit` |
| `GET /api/me/posts/:id` | Propietario | Detalle de publicación propia para el editor |
| `POST /api/posts` | Autor | `{ title, excerpt, content, coverUrl, categoryId, tags }` -> crea en estado `draft` (`201`). `content` admite Markdown ligero renderizado de forma segura en el cliente; `coverUrl` admite URL `http/https` (máx. 2048), `/assets/...` o imagen `data:image/(jpeg\|png\|webp)` (máx. 260 KB en base64) |
| `PUT /api/posts/:id` | Propietario | Actualiza campos propios conservando `publishedAt` (`403` si es ajeno, `409` si está archivado) |
| `PATCH /api/posts/:id/publish` | Propietario | `{ published: true \| false }` -> exige título y >= 50 caracteres para publicar (`400` si no cumple) |
| `DELETE /api/posts/:id` | Propietario | Borrado lógico: cambia `status` a `archived` |

Ejemplo de `POST /api/posts`:

```json
{
  "title": "Introducción a índices en MongoDB",
  "excerpt": "Guía breve para mejorar consultas de lectura.",
  "content": "Texto del borrador...",
  "categoryId": "67a1...",
  "tags": ["mongodb", "backend"]
}
```

Respuesta `201`:

```json
{
  "success": true,
  "data": {
    "post": {
      "_id": "67a2...",
      "title": "Introducción a índices en MongoDB",
      "slug": "introduccion-a-indices-en-mongodb-a1b2",
      "status": "draft",
      "publishedAt": null
    }
  },
  "message": "Borrador creado correctamente"
}
```

## 5. Comentarios y reacciones (`/api`)

| Método y ruta | Acceso | Body / Notas |
|---|---|---|
| `GET /api/posts/:id/comments` | Público | Query: `page`, `limit`. Solo comentarios `visible` |
| `POST /api/posts/:id/comments` | Autenticado | `{ body }` -> `201` (`401` sin login) |
| `PUT /api/comments/:id` | Autor del comentario | `{ body }` -> actualiza el texto del comentario propio (`403` si es ajeno) |
| `DELETE /api/comments/:id` | Autor del post, autor del comentario o Admin | Cambia `status` a `hidden` |
| `GET /api/posts/:id/reactions` | Público (opcional auth) | Devuelve `{ counts: { like }, mine: [] }` |
| `POST /api/posts/:id/reactions` | Autenticado | `{ type: "like" }` -> agrega o quita reacción (toggle) |
| `PUT /api/posts/:id/reactions` | Autenticado | `{ type: "like" }` -> agrega sin duplicar |
| `DELETE /api/posts/:id/reactions/:type` | Autenticado | Quita la reacción del usuario |
| `GET /api/posts/:id/bookmark` | Público (opcional auth) | Devuelve `{ saved: true \| false }` |
| `PUT /api/posts/:id/bookmark` | Autenticado | Guarda el artículo para leer después (idempotente) |
| `DELETE /api/posts/:id/bookmark` | Autenticado | Quita el artículo de guardados |

## 6. Administración (`/api/admin`, requiere rol `admin`)

| Método y ruta | Propósito |
|---|---|
| `GET /api/admin/stats` | Totales `{ users, blogs, posts }` |
| `GET /api/admin/users` / `PATCH /api/admin/users/:id/status` | Listar y activar/desactivar usuarios (`active` / `inactive`) |
| `GET /api/admin/blogs` / `PATCH /api/admin/blogs/:id/status` | Listar y activar/desactivar blogs (`active` / `inactive`) |
| `GET /api/admin/posts` / `PATCH /api/admin/posts/:id/status` | Listar y moderar publicaciones (`archived` / `draft`) |
| `GET /api/admin/comments` / `PATCH /api/admin/comments/:id/status` | Listar y ocultar/mostrar comentarios (`hidden` / `visible`) |
| `GET /api/admin/categories` / `POST /api/admin/categories` / `PUT /api/admin/categories/:id` | Listar, crear, editar y activar/desactivar categorías globales |

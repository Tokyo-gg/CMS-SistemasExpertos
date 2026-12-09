# Punto - CMS de Blogs

Aplicación web de blogs multiusuario hecha con HTML, CSS, Bootstrap 5, JavaScript, Node.js, Express y MongoDB.

Video: https://youtu.be/xpnTtTzqu2E
Demo en línea: https://cms-sistemasexpertos.onrender.com

Integrantes: 
- Gerardo Antonio González Vargas 20171031364
- Andrée Gabriel Varela Guerrero 20221002503
- Pablo Cesar Flores Rivera 20201004846

## Estructura

- `Frontend/`: las 9 vistas HTML (`index`, `auth`, `dashboard`, `my-posts`, `editor`, `blog-settings`, `blog`, `post`, `admin`), estilos en `css/styles.css` y módulos JavaScript en `js/`.
- `backend/`: API REST en Express (`src/routes`, `src/controllers`, `src/services`, `src/models`, `src/middlewares`) y script de datos iniciales en `src/seeds/seed.js`.

## Requisitos

- Node.js 18 o superior
- MongoDB local o MongoDB Atlas

## Instalación

1. Clonar el repositorio y entrar a `backend`:

bash
git clone https://github.com/Tokyo-gg/CMS-SistemasExpertos.git
cd CMS-SistemasExpertos/backend


2. Instalar dependencias:

bash
npm install


3. Crear `backend/.env` a partir de `backend/.env.example`:

En Windows (PowerShell):

Copy-Item .env.example .env


En Linux / macOS:

bash
cp .env.example .env


4. Completar las variables en `backend/.env`:

- `PORT`: puerto del servidor (por defecto `3000`).
- `MONGODB_URI`: URL de conexión a MongoDB.
- `JWT_SECRET`: clave para firmar los tokens (mínimo 32 caracteres).
- `JWT_EXPIRES_IN`: duración de la sesión (por ejemplo `7d`).
- `CLIENT_URL`: origen permitido para CORS (opcional, por ejemplo `http://localhost:3000`).
- `ADMIN_NAME`, `ADMIN_USERNAME`, `ADMIN_EMAIL` y `ADMIN_PASSWORD` (mínimo 12 caracteres): datos de la cuenta administradora que crea el seed.

## Datos de prueba

Para cargar las categorías, el administrador y algunos autores, blogs, artículos y comentarios de ejemplo, correr dentro de `backend/`:

bash
npm run seed


Si ya se ejecutó antes, no duplica registros.

Cuentas de ejemplo que deja listas el seed:

| Rol | Correo | Contraseña |
|---|---|---|
| Admin | El configurado en `ADMIN_EMAIL` | La configurada en `ADMIN_PASSWORD` |
| Autor | `sofia@punto.local` | `AutorPunto123!` |
| Autor | `daniel@punto.local` | `AutorPunto123!` |
| Autor | `elena@punto.local` | `AutorPunto123!` |

## Ejecución

Dentro de `backend/`:

bash
npm run dev


También se puede iniciar sin recarga automática con `npm start`.

Express sirve tanto la API en `/api` como los archivos de `Frontend/`:

- Sitio web: `http://localhost:3000`
- Comprobación de estado: `http://localhost:3000/api/health`

## Endpoints principales

- **Autenticación y perfil:** `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`, `PUT /api/auth/me`
- **Categorías:** `GET /api/categories`
- **Blogs, seguimiento y RSS:** `GET /api/blogs`, `GET /api/blogs/:slug`, `GET /api/blogs/:slug/rss.xml`, `GET/PUT/DELETE /api/blogs/:id/follow`, `GET /api/me/blog`, `POST /api/blogs`, `PUT /api/blogs/:id`
- **Publicaciones y guardados:** `GET /api/posts`, `GET /api/posts/:slug`, `GET /api/me/stats`, `GET /api/me/posts`, `GET /api/me/posts/:id`, `GET /api/me/bookmarks`, `GET/PUT/DELETE /api/posts/:id/bookmark`, `POST /api/posts`, `PUT /api/posts/:id`, `PATCH /api/posts/:id/publish`, `DELETE /api/posts/:id`
- **Comentarios y reacciones:** `GET /api/posts/:id/comments`, `POST /api/posts/:id/comments`, `PUT /api/comments/:id`, `DELETE /api/comments/:id`, `GET /api/posts/:id/reactions`, `POST /api/posts/:id/reactions`, `PUT /api/posts/:id/reactions`, `DELETE /api/posts/:id/reactions/:type`
- **Administración:** `GET /api/admin/stats`, `GET /api/admin/users`, `PATCH /api/admin/users/:id/status`, `GET /api/admin/blogs`, `PATCH /api/admin/blogs/:id/status`, `GET /api/admin/posts`, `PATCH /api/admin/posts/:id/status`, `GET /api/admin/comments`, `PATCH /api/admin/comments/:id/status`, `GET /api/admin/categories`, `POST /api/admin/categories`, `PUT /api/admin/categories/:id`

## Documentación

- [Análisis del sistema](docs/ANALISIS.md)
- [Arquitectura y modelo de datos](docs/ARQUITECTURA.md)
- [Diseño visual y mapa de navegación](docs/DISENO.md)
- [Documentación de la API REST](docs/API.md)
- [Matriz de pruebas](docs/PRUEBAS.md)
- [Manual de usuario y guion de demostración](docs/MANUAL.md)

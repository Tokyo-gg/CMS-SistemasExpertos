# Arquitectura y modelo de datos

## Arquitectura del sistema

El proyecto sigue una arquitectura cliente-servidor por capas. El navegador nunca accede directo a MongoDB: toda lectura y escritura pasa por la API REST de Express, que además sirve los archivos estáticos de `Frontend/`.

```mermaid
flowchart LR
    U["Navegador (HTML5, CSS3, Bootstrap 5, JS)"] -->|"fetch + async/await (JSON + JWT)"| R["Rutas API (Express)"]
    R -->|"Middlewares (auth, roles)"| C["Controladores"]
    C --> S["Servicios (reglas editoriales y propiedad)"]
    S --> M["Modelos Mongoose"]
    M --> DB[("MongoDB")]
```

**Responsabilidad de cada capa:**

- **Frontend (`Frontend/`):** vistas públicas y privadas separadas en módulos JS (`apiClient.js`, `auth.js`, `blogs.js`, `posts.js`, `comments.js`, `admin.js`, `theme.js`).
- **Rutas (`backend/src/routes/`):** definen URL, método HTTP y middlewares de autenticación (`authenticate`, `optionalAuth`) y rol (`authorize`).
- **Controladores (`backend/src/controllers/`):** reciben la petición HTTP, delegan al servicio y responden con JSON y el código de estado correspondiente.
- **Servicios (`backend/src/services/`):** aplican reglas de negocio (unicidad, estado publicado, longitud mínima, normalización de etiquetas, verificación de autor/propietario y borrado lógico).
- **Modelos (`backend/src/models/`):** definen esquemas, validaciones e índices en MongoDB.

## Modelo de datos en MongoDB

```mermaid
erDiagram
    USERS ||--o| BLOGS : "ownerId (1 a 1)"
    USERS ||--o{ POSTS : "authorId"
    BLOGS ||--o{ POSTS : "blogId"
    CATEGORIES ||--o{ POSTS : "categoryId"
    POSTS ||--o{ COMMENTS : "postId"
    USERS ||--o{ COMMENTS : "authorId"
    POSTS ||--o{ REACTIONS : "postId"
    USERS ||--o{ REACTIONS : "userId"

    USERS {
        ObjectId _id PK
        string name
        string username UK
        string email UK
        string passwordHash
        string role
        string bio
        string avatarUrl
        string status
        date createdAt
    }

    BLOGS {
        ObjectId _id PK
        ObjectId ownerId UK
        string name
        string slug UK
        string description
        string logoUrl
        string coverUrl
        string status
    }

    CATEGORIES {
        ObjectId _id PK
        string name
        string slug UK
        string description
        string status
    }

    POSTS {
        ObjectId _id PK
        ObjectId blogId FK
        ObjectId authorId FK
        ObjectId categoryId FK
        string title
        string slug UK
        string excerpt
        string content
        string coverUrl
        array tags
        string status
        date publishedAt
        date updatedAt
    }

    COMMENTS {
        ObjectId _id PK
        ObjectId postId FK
        ObjectId authorId FK
        string body
        string status
        date createdAt
    }

    REACTIONS {
        ObjectId _id PK
        ObjectId postId FK
        ObjectId userId FK
        string type
        date createdAt
    }
```

## Decisiones clave de integridad y seguridad

1. **Cómo se evitan duplicados:**
   - Índices únicos en MongoDB sobre `users.email`, `users.username`, `blogs.ownerId` (un blog por autor), `blogs.slug`, `posts.slug` y `categories.slug`.
   - Índice único compuesto `{ postId: 1, userId: 1, type: 1 }` en `reactions` para impedir reacciones repetidas del mismo usuario.
   - Normalización de etiquetas y categorías mediante `toSlug()` antes de guardar, y validación de nombre repetido al crear o renombrar categorías.
   - El manejador de errores (`errorHandler.js`) convierte errores de clave duplicada (`11000`) en respuestas HTTP `409`.
2. **Cómo se consultan artículos por blog y contenido visible:**
   - Cada documento de `posts` guarda `blogId`, `authorId` y `categoryId` como `ObjectId` con índice compuesto `{ status: 1, publishedAt: -1 }`.
   - Las consultas públicas (`GET /api/posts`, `GET /api/posts/:slug`, `GET /api/blogs/:slug`) siempre filtran por `status: "published"` y excluyen usuarios, blogs o categorías inactivos.
3. **Cómo se evita que un autor modifique contenido ajeno:**
   - Antes de editar, publicar/despublicar o archivar, los servicios comprueban `post.authorId.equals(userId)` o `blog.ownerId.equals(userId)`. Si no coincide, el servidor responde `403` y no aplica cambios.
4. **Borrado lógico sin romper referencias:**
   - Archivar o moderar cambia `status` (`archived`, `inactive`, `hidden`) en lugar de eliminar documentos físicamente, preservando integridad en comentarios, blogs y métricas.

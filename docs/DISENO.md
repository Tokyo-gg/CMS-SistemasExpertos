# Diseño visual y mapa de navegación

## Mapa de navegación por rol

```mermaid
flowchart TD
    INDEX["Inicio / Explorar (index.html)"] --> POST["Detalle de artículo (post.html)"]
    INDEX --> AUTH["Registro e inicio de sesión (auth.html)"]
    POST --> BLOG["Blog público (blog.html)"]
    BLOG --> POST

    AUTH -->|"Rol autor"| DASH["Escritorio (dashboard.html)"]
    AUTH -->|"Rol admin"| ADMIN["Administración (admin.html)"]

    DASH --> MYPOSTS["Mis publicaciones (my-posts.html)"]
    DASH --> EDITOR["Editor (editor.html)"]
    DASH --> SETTINGS["Mi blog y perfil (blog-settings.html)"]
    MYPOSTS --> EDITOR
    SETTINGS --> BLOG
```

- **Visitante:** accede a `index.html`, `blog.html`, `post.html` y `auth.html`.
- **Autor:** conserva las vistas públicas y accede a `dashboard.html`, `my-posts.html`, `editor.html` y `blog-settings.html`, además de comentar y dar "Me gusta" en `post.html`.
- **Administrador:** accede a `admin.html` y a las vistas públicas (con moderación de comentarios).

## Estructura de las 9 pantallas

| Pantalla | Archivo | Bloques principales |
|---|---|---|
| Inicio público | `index.html` | Barra superior, encabezado compacto, buscador en una línea con filtros desplegables, grilla de artículos publicados y paginación. |
| Acceso | `auth.html` | Selector de pestañas (`Iniciar sesión` / `Crear cuenta`) y formulario centrado con validación. |
| Escritorio | `dashboard.html` | Franja con 4 métricas (`Publicaciones`, `Borradores`, `Comentarios`, `Me gusta`), lista de artículos recientes y acceso a configurar el blog. |
| Mis publicaciones | `my-posts.html` | Filtros por estado (`Todos`, `Borradores`, `Publicados`, `Archivados`), buscador por título y tabla con acciones (`Editar`, `Ver`, `Archivar`). |
| Editor | `editor.html` | Barra de estado (estado actual, palabras, tiempo de lectura), hoja de escritura (título, resumen, contenido) y panel lateral con categoría, etiquetas, slug, portada y acciones (`Publicar`, `Guardar borrador`, `Despublicar`). |
| Mi blog | `blog-settings.html` | Formulario de datos del blog, formulario de perfil público del autor y tarjeta de vista previa en vivo. |
| Blog público | `blog.html` | Cabecera del blog (portada/logo opcionales, descripción, firma del autor) y listado paginado de publicaciones en columna de ~70 caracteres. |
| Detalle de artículo | `post.html` | Columna de lectura (~70 caracteres), metadatos y tiempo de lectura, etiquetas filtrables, botón "Me gusta", formulario de comentarios y moderación. |
| Administración | `admin.html` | 3 métricas globales (`Usuarios`, `Blogs`, `Publicaciones`), pestañas por recurso, buscador, formulario de categorías y tabla de moderación. |

## Identidad visual (Marfil y Borgoña)

Se definió una identidad propia de estilo editorial impreso con bordes rectos de `2px`, tipografía variable `Archivo Variable` (cargada desde `cdn.jsdelivr.net` para cumplir la CSP) y soporte de modo claro y oscuro mediante `data-bs-theme` de Bootstrap 5.3 (`js/theme.js`).

| Token | Modo claro | Modo oscuro |
|---|---|---|
| Papel (fondo) | `#F2EFEA` | `#171214` |
| Campo (superficie) | `#FAF8F5` | `#221A1D` |
| Tinta (texto principal) | `#1C1618` | `#F4EEF0` |
| Texto secundario | `#5B4E53` | `#B3A1A8` |
| Acento borgoña | `#9A2347` | `#F2799D` |

Estados semánticos con texto y contraste AA+: verde salvia (`publicado`, `activo`), durazno (`borrador`), gris malva (`archivado`, `inactivo`, `oculto`) y rosa/carmesí (`error`, acciones de riesgo).

# Documento de análisis del CMS de blogs multiusuario

## 1. Problema

La publicación y administración de contenido digital requiere un espacio donde diferentes autores puedan organizar sus artículos, controlar su publicación y relacionarse con los lectores. El proyecto propone una plataforma web que centralice estas actividades y mantenga separados los contenidos privados de los públicos.

## 2. Objetivos

**Objetivo general:** desarrollar un CMS multiusuario para crear, gestionar y publicar contenido digital mediante una interfaz web responsive, una API propia y persistencia en MongoDB.

**Objetivos específicos:**

- Construir interfaces con HTML5, CSS3 y Bootstrap 5.
- Consumir la API y mostrar contenido dinámico con JavaScript, fetch y async/await.
- Desarrollar una API REST con Node.js y Express y almacenar los datos en MongoDB.
- Implementar autenticación, roles y control de propiedad en el servidor.
- Gestionar blogs, borradores, publicaciones, comentarios y reacciones.

## 3. Alcance

El sistema permitirá registrar usuarios, iniciar sesión, configurar un blog por autor como alcance mínimo, crear artículos, guardarlos como borrador, editarlos, publicarlos, despublicarlos y archivarlos. Los visitantes podrán explorar y buscar contenido público; los usuarios autenticados podrán comentar y reaccionar. El administrador gestionará usuarios, blogs y categorías y moderará contenido.

El contenido persistirá en MongoDB y se servirá mediante la API. El frontend no se conectará directamente a la base de datos ni simulará el backend con localStorage. Varios blogs por usuario y las demás funcionalidades adicionales de los lineamientos quedan fuera del alcance mínimo y podrán evaluarse después.

## 4. Actores y permisos

- **Visitante:** explora, busca y lee publicaciones visibles, blogs, perfiles y comentarios; puede registrarse e iniciar sesión.
- **Autor:** actualiza su perfil, configura su blog, administra sus artículos, modera comentarios de estos y consulta sus métricas.
- **Administrador:** gestiona usuarios, blogs y categorías; modera publicaciones y comentarios; desactiva cuentas o contenido y consulta métricas generales.

## 5. Requisitos funcionales

| Código | Requisito |
|---|---|
| RF-01 | Registrar una cuenta con nombre, correo, username y contraseña; correo y username únicos. |
| RF-02 | Iniciar sesión mediante credenciales y establecer sesión o token. |
| RF-03 | Consultar y actualizar los datos públicos del autor. |
| RF-04 | Crear y configurar un blog con nombre, descripción, imagen y slug único. |
| RF-05 | Mostrar el blog público y únicamente sus publicaciones publicadas y visibles. |
| RF-06 | Mostrar un dashboard privado con resumen y accesos rápidos. |
| RF-07 | Crear artículos con título, contenido, portada, categoría y etiquetas. |
| RF-08 | Guardar borradores y permitir su edición posterior. |
| RF-09 | Publicar y registrar la fecha de publicación. |
| RF-10 | Permitir al autor editar únicamente sus publicaciones. |
| RF-11 | Archivar contenido propio con confirmación. |
| RF-12 | Listar publicaciones públicas con paginación y orden por fecha. |
| RF-13 | Buscar por título y filtrar por categoría, etiqueta o autor. |
| RF-14 | Mostrar el detalle del artículo y sus datos asociados. |
| RF-15 | Permitir comentarios autenticados y su moderación por autor o administrador. |
| RF-16 | Agregar o quitar reacciones sin duplicarlas. |
| RF-17 | Administrar usuarios, blogs, categorías, publicaciones y comentarios. |
| RF-18 | Verificar autenticación, roles y propiedad en el servidor. |
| RF-19 | Mostrar estados de carga, vacío, éxito y error. |
| RF-20 | Proporcionar rutas amigables y únicas para blogs y artículos. |

## 6. Reglas de negocio

1. El correo y el username son únicos.
2. El slug del blog es único; el del artículo es único según la estrategia documentada.
3. Un autor solo modifica, publica o archiva su propio contenido.
4. Los visitantes no autenticados solo consultan contenido publicado y visible.
5. Los borradores y artículos archivados no aparecen en consultas públicas.
6. Para publicar se requiere título y contenido mínimo.
7. El backend registra la fecha de publicación y la edición no elimina la fecha original.
8. Las categorías y etiquetas se normalizan para evitar duplicados inconsistentes.
9. Un usuario no puede registrar dos reacciones iguales para un mismo artículo.
10. Cada comentario se asocia a una publicación y a un usuario y puede moderarse.
11. Al desactivar un usuario o blog se oculta su contenido conforme a una política definida.
12. Las reglas críticas se validan en el backend, aunque también se validen en el frontend.

**Decisiones propuestas para concretar el alcance:** permitir un blog por usuario; usar un slug de artículo único en toda la plataforma; ocultar públicamente el contenido de usuarios o blogs desactivados; despublicar mediante el retorno a borrador y archivar mediante baja lógica. Estas decisiones deben revisarse con el equipo antes de implementarlas.

## 7. Requisitos técnicos y de calidad

- Frontend con HTML5 semántico, formularios accesibles, CSS3, Bootstrap 5 y JavaScript moderno. Consumir la API con fetch y async/await y separar los módulos de autenticación, blogs, publicaciones, comentarios y cliente API.
- Backend con Node.js y Express, organizado en rutas, controladores, servicios y modelos. Validar datos, parámetros, roles y propiedad; centralizar errores y usar variables de entorno.
- MongoDB con referencias, validación de campos, índices únicos para correo, username y slugs, y datos de prueba con varios autores, blogs, artículos y comentarios.
- Guardar contraseñas con hash seguro; no exponer hashes, secretos ni errores internos. Validar longitud de texto y tipo y tamaño de imágenes; sanitizar HTML si se permite contenido enriquecido.
- Ofrecer diseño responsive, paginación y estados claros para operaciones asíncronas.

## 8. Organización de la arquitectura

La arquitectura describe cómo se reparten las responsabilidades entre las tecnologías exigidas:

**Navegador (HTML5, CSS3, Bootstrap 5 y JavaScript) → API REST (Node.js y Express: rutas → controladores → servicios → modelos) → MongoDB.**

Las rutas reciben las solicitudes y aplican middleware; los controladores gestionan solicitudes y respuestas; los servicios aplican reglas y permisos; los modelos representan y consultan los datos. El navegador consume la API y muestra los resultados. Esta organización no añade otra tecnología obligatoria.

## 9. Modelo de datos propuesto

| Colección | Datos principales y relaciones |
|---|---|
| users | Nombre, username, correo, hash, rol, biografía, avatar y estado. |
| blogs | Propietario (referencia a users), nombre, descripción, slug, imágenes y estado. |
| posts | Blog y autor (referencias), título, slug, contenido, portada, categoría, etiquetas, estado y fechas. |
| categories | Nombre, slug, descripción y estado. |
| comments | Publicación y autor (referencias), texto, estado y fechas. |
| reactions | Publicación y usuario (referencias), tipo y fecha. |

Se proponen índices únicos para correo, username y slugs, y un índice compuesto para impedir reacciones duplicadas. Las consultas por blog utilizarán la referencia blogId. Antes de modificar un blog o artículo, el servidor comparará su propietario o autor con el usuario autenticado.

## 10. Pantallas y navegación

Se necesitan nueve vistas mínimas: inicio público; registro e inicio de sesión; dashboard del autor; configuración del blog; listado de publicaciones propias por estado; editor; página pública del blog; detalle del artículo con comentarios y reacciones; y panel administrativo. Los wireframes propios y el mapa de navegación se elaborarán como entregables de diseño.

## 11. Pruebas mínimas

La matriz de pruebas deberá recoger precondiciones, pasos, datos, resultado esperado y obtenido, estado y evidencia para: registro con correo duplicado; login incorrecto; edición de artículo ajeno; consulta de borrador por visitante; guardar borrador; publicar artículo válido; publicar sin título o contenido; comentar sin login; reaccionar dos veces; buscar por categoría; moderar artículo; y caída de la API con opción de reintento. Se añadirá una comprobación de persistencia tras reiniciar el servidor.

## 12. Entregables

Documento de análisis; wireframes, mapa de navegación y diseño visual; diagramas de arquitectura y modelo de datos; código frontend y backend; datos de prueba y seed o instrucciones de carga; documentación de API; matriz y evidencia de pruebas; manual para los tres roles; README con instalación, variables de entorno de ejemplo y ejecución; repositorio Git con historial; presentación y demostración en vivo.

import "dotenv/config";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { connectDB } from "../config/db.js";
import { User, USER_ROLES, USER_STATUS } from "../models/User.js";
import { Blog, BLOG_STATUS } from "../models/Blog.js";
import { Category, CATEGORY_STATUS } from "../models/Category.js";
import { Post, POST_STATUS } from "../models/Post.js";
import { Comment, COMMENT_STATUS } from "../models/Comment.js";
import { Reaction } from "../models/Reaction.js";
import { toSlug } from "../utils/slug.js";

const CATEGORIES = [
  {
    name: "Tecnología",
    description: "Herramientas digitales, sistemas distribuidos y arquitectura moderna.",
  },
  {
    name: "Programación",
    description: "Desarrollo web, bases de datos, APIs REST y buenas prácticas de código.",
  },
  {
    name: "Diseño",
    description: "Tipografía, diseño editorial, accesibilidad e interfaces web.",
  },
  {
    name: "Educación",
    description: "Métodos de estudio, aprendizaje continuo y guías prácticas.",
  },
  {
    name: "Estilo de vida",
    description: "Hábitos de escritura, lectura y organización personal.",
  },
];

const DEMO_PASSWORD = "AutorPunto123!";

const DEMO_AUTHORS = [
  {
    name: "Sofía Reyes",
    username: "sofia_reyes",
    email: "sofia@punto.local",
    bio: "Ingeniera de software enfocada en APIs REST, bases de datos documentales y arquitectura limpia.",
    blog: {
      name: "Cuaderno de Ingeniería",
      slug: "cuaderno-ingenieria",
      description: "Notas técnicas sobre Node.js, Express, MongoDB y diseño de servicios web.",
    },
  },
  {
    name: "Daniel Castro",
    username: "daniel_castro",
    email: "daniel@punto.local",
    bio: "Diseñador de interfaces y lector habitual de prensa cultural y sistemas tipográficos.",
    blog: {
      name: "Taller Editorial",
      slug: "taller-editorial",
      description: "Ensayos sobre tipografía web, contraste accesible y diseño minimalista.",
    },
  },
  {
    name: "Elena Mora",
    username: "elena_mora",
    email: "elena@punto.local",
    bio: "Docente universitaria interesada en metodologías activas y escritura académica clara.",
    blog: {
      name: "Notas de Aula",
      slug: "notas-de-aula",
      description: "Guías de estudio, organización académica y proyectos prácticos.",
    },
  },
];

const DEMO_POSTS = [
  {
    authorUsername: "sofia_reyes",
    categorySlug: "programacion",
    slug: "consultas-eficientes-en-mongodb-con-indices",
    title: "Consultas eficientes en MongoDB con índices compuestos",
    excerpt: "Cómo identificar escaneos completos en colecciones crecientes y definir índices útiles sin sobrecargar las escrituras.",
    content:
      "Cuando una aplicación inicia con pocos documentos, casi cualquier consulta parece instantánea. El problema aparece cuando las colecciones crecen y los listados públicos necesitan filtrar por estado y ordenar por fecha de publicación al mismo tiempo.\n\n## Índices compuestos en la práctica\n\nDefinir un índice compuesto como `{ status: 1, publishedAt: -1 }` reduce drásticamente el tiempo de respuesta y evita recorrer documentos que nunca serán visibles para el visitante.\n\n> Antes de agregar un índice nuevo conviene revisar los patrones reales de lectura y validar con `explain()` que el motor lo utiliza.\n\n## Reglas básicas que sí escalan\n\n- **Índices únicos** para correos, nombres de usuario y slugs, delegando la integridad directamente a MongoDB.\n- **Proyecciones limpias** para no devolver texto pesado en listados.\n- **Borrado lógico** para conservar historial sin romper referencias.",
    tags: ["mongodb", "indices", "backend"],
    coverUrl: "/assets/covers/programacion.jpg",
    status: POST_STATUS.PUBLISHED,
    daysAgo: 6,
  },
  {
    authorUsername: "daniel_castro",
    categorySlug: "diseno",
    slug: "contraste-y-tipografia-en-medios-digitales",
    title: "Contraste y tipografía en medios digitales de lectura larga",
    excerpt: "Decisiones prácticas de jerarquía visual, medida de línea y modo claro y oscuro para que leer en pantalla no canse.",
    content:
      "Diseñar una plataforma de lectura implica quitar todo lo que compite con el texto. Una medida cómoda cercana a los setenta caracteres por línea y un interlineado generoso hacen una diferencia inmediata frente a párrafos extendidos de borde a borde.\n\nEl modo oscuro no consiste en invertir colores de forma mecánica, sino en ajustar superficies, bordes y tonos de acento para conservar relaciones de contraste accesibles en ambos temas.\n\nCuando la jerarquía tipográfica está bien resuelta, el lector identifica de un vistazo el tema, el autor y la estructura del artículo sin necesidad de adornos innecesarios.",
    tags: ["diseno", "tipografia", "accesibilidad"],
    coverUrl: "/assets/covers/diseno.jpg",
    status: POST_STATUS.PUBLISHED,
    daysAgo: 4,
  },
  {
    authorUsername: "elena_mora",
    categorySlug: "educacion",
    slug: "organizar-apuntes-y-proyectos-en-un-semestre",
    title: "Cómo organizar apuntes y proyectos durante el semestre",
    excerpt: "Un método simple basado en resúmenes breves y entregas semanales para evitar acumular trabajo al final del periodo.",
    content:
      "Gran parte del estrés en los proyectos integradores surge de dejar la documentación y las pruebas para la última semana. Dividir el trabajo en entregas cortas permite detectar fallos de integración mucho antes de la defensa.\n\nDedicar diez minutos al final de cada sesión a escribir qué se construyó, qué quedó pendiente y cómo probarlo convierte los apuntes en una guía viva para todo el equipo.\n\nEscribir con claridad no solo ayuda a aprobar una evaluación: también obliga a comprender a fondo las decisiones técnicas detrás de cada módulo.",
    tags: ["educacion", "organizacion", "proyectos"],
    coverUrl: "/assets/covers/educacion.jpg",
    status: POST_STATUS.PUBLISHED,
    daysAgo: 2,
  },
  {
    authorUsername: "sofia_reyes",
    categorySlug: "tecnologia",
    slug: "control-de-propiedad-y-roles-en-apis-rest",
    title: "Control de propiedad y roles en APIs REST con Express",
    excerpt: "Por qué ocultar botones en la interfaz nunca basta y cómo separar autenticación, autorización y reglas de negocio.",
    content:
      "En un sistema multiusuario existen al menos tres niveles de control: comprobar quién realiza la solicitud, verificar si su rol permite acceder a la ruta y confirmar que el recurso realmente le pertenece.\n\nSeparar estas verificaciones entre middlewares y servicios mantiene los controladores limpios y garantiza respuestas coherentes con códigos HTTP 401 y 403 ante cualquier intento no autorizado.\n\nAdemás, aplicar borrado lógico en lugar de eliminaciones físicas evita dejar comentarios o publicaciones huérfanas cuando un contenido es archivado o moderado.",
    tags: ["express", "seguridad", "api-rest"],
    coverUrl: "/assets/covers/tecnologia.jpg",
    status: POST_STATUS.PUBLISHED,
    daysAgo: 1,
  },
  {
    authorUsername: "sofia_reyes",
    categorySlug: "programacion",
    slug: "borrador-arquitectura-en-capas-node",
    title: "Notas en borrador sobre arquitectura en capas con Node.js",
    excerpt: "Esquema preliminar sobre separación de rutas, controladores, servicios y modelos.",
    content:
      "Borrador privado de Sofía para documentar la separación de responsabilidades en el servidor Express antes de publicarlo.",
    tags: ["nodejs", "arquitectura"],
    coverUrl: "/assets/covers/programacion.jpg",
    status: POST_STATUS.DRAFT,
    daysAgo: null,
  },
  {
    authorUsername: "daniel_castro",
    categorySlug: "estilo-de-vida",
    slug: "archivo-notas-anteriores-del-taller",
    title: "Notas anteriores del taller (archivado)",
    excerpt: "Registro antiguo retirado de las vistas públicas mediante borrado lógico.",
    content:
      "Este artículo se conserva archivado en la base de datos para comprobar que el contenido retirado no aparece en los listados públicos ni en búsquedas.",
    tags: ["archivo"],
    coverUrl: "/assets/covers/estilo-de-vida.jpg",
    status: POST_STATUS.ARCHIVED,
    daysAgo: 15,
  },
];

const DEMO_COMMENTS = [
  {
    postSlug: "consultas-eficientes-en-mongodb-con-indices",
    authorUsername: "daniel_castro",
    body: "Muy clara la explicación sobre índices compuestos. Nos ayudó a entender por qué conviene indexar estado junto con la fecha.",
  },
  {
    postSlug: "consultas-eficientes-en-mongodb-con-indices",
    authorUsername: "elena_mora",
    body: "Excelente ejemplo para mostrar en clase cómo MongoDB aplica los índices únicos sin duplicar registros.",
  },
  {
    postSlug: "contraste-y-tipografia-en-medios-digitales",
    authorUsername: "sofia_reyes",
    body: "Totalmente de acuerdo con cuidar la medida de línea en textos técnicos largos; se nota mucho la diferencia en el modo oscuro.",
  },
  {
    postSlug: "organizar-apuntes-y-proyectos-en-un-semestre",
    authorUsername: "daniel_castro",
    body: "Documentar los avances cortos cada semana ahorra muchísimo tiempo antes de la presentación final.",
  },
];

const DEMO_REACTIONS = [
  { postSlug: "consultas-eficientes-en-mongodb-con-indices", username: "daniel_castro" },
  { postSlug: "consultas-eficientes-en-mongodb-con-indices", username: "elena_mora" },
  { postSlug: "contraste-y-tipografia-en-medios-digitales", username: "sofia_reyes" },
  { postSlug: "organizar-apuntes-y-proyectos-en-un-semestre", username: "sofia_reyes" },
];

async function seedAdmin() {
  const email = process.env.ADMIN_EMAIL.toLowerCase();
  const exists = await User.findOne({ email });
  if (exists) {
    console.log("Admin ya existe, se omite");
    return exists;
  }

  const admin = await User.create({
    name: process.env.ADMIN_NAME,
    username: process.env.ADMIN_USERNAME,
    email,
    passwordHash: await bcrypt.hash(process.env.ADMIN_PASSWORD, 10),
    role: USER_ROLES.ADMIN,
    status: USER_STATUS.ACTIVE,
  });
  console.log("Admin creado");
  return admin;
}

async function seedCategories() {
  const map = new Map();
  for (const item of CATEGORIES) {
    const slug = toSlug(item.name);
    const cat = await Category.findOneAndUpdate(
      { slug },
      {
        $setOnInsert: {
          name: item.name,
          slug,
          description: item.description,
          status: CATEGORY_STATUS.ACTIVE,
        },
      },
      { upsert: true, returnDocument: "after" },
    );
    map.set(slug, cat);
  }
  console.log("Categorías listas:", map.size);
  return map;
}

async function seedAuthorsAndBlogs() {
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const usersByUsername = new Map();
  const blogsByUsername = new Map();

  for (const author of DEMO_AUTHORS) {
    let user = await User.findOne({
      $or: [{ email: author.email }, { username: author.username }],
    });

    if (!user) {
      user = await User.create({
        name: author.name,
        username: author.username,
        email: author.email,
        passwordHash,
        role: USER_ROLES.AUTHOR,
        bio: author.bio,
        status: USER_STATUS.ACTIVE,
      });
    }
    usersByUsername.set(author.username, user);

    let blog = await Blog.findOne({ ownerId: user._id });
    if (!blog) {
      blog = await Blog.create({
        ownerId: user._id,
        name: author.blog.name,
        slug: author.blog.slug,
        description: author.blog.description,
        status: BLOG_STATUS.ACTIVE,
      });
    }
    blogsByUsername.set(author.username, blog);
  }

  console.log("Autores y blogs de prueba listos:", usersByUsername.size);
  return { usersByUsername, blogsByUsername };
}

async function seedPosts(categoriesMap, usersByUsername, blogsByUsername) {
  const postsBySlug = new Map();
  const now = Date.now();

  for (const item of DEMO_POSTS) {
    let post = await Post.findOne({ slug: item.slug });
    if (!post) {
      const author = usersByUsername.get(item.authorUsername);
      const blog = blogsByUsername.get(item.authorUsername);
      const category = categoriesMap.get(item.categorySlug);
      if (!author || !blog || !category) continue;

      const publishedAt =
        item.daysAgo != null ? new Date(now - item.daysAgo * 86400000) : null;

      post = await Post.create({
        blogId: blog._id,
        authorId: author._id,
        categoryId: category._id,
        title: item.title,
        slug: item.slug,
        excerpt: item.excerpt,
        content: item.content,
        coverUrl: item.coverUrl || "",
        tags: item.tags.map((t) => toSlug(t)).filter(Boolean),
        status: item.status,
        publishedAt,
      });
    } else if (!post.coverUrl && item.coverUrl) {
      post.coverUrl = item.coverUrl;
      await post.save();
    }
    postsBySlug.set(item.slug, post);
  }

  console.log("Publicaciones de prueba listas:", postsBySlug.size);
  return postsBySlug;
}

async function seedCommentsAndReactions(postsBySlug, usersByUsername) {
  let commentsCreated = 0;
  for (const item of DEMO_COMMENTS) {
    const post = postsBySlug.get(item.postSlug);
    const author = usersByUsername.get(item.authorUsername);
    if (!post || !author) continue;

    const exists = await Comment.findOne({
      postId: post._id,
      authorId: author._id,
      body: item.body,
    });

    if (!exists) {
      await Comment.create({
        postId: post._id,
        authorId: author._id,
        body: item.body,
        status: COMMENT_STATUS.VISIBLE,
      });
      commentsCreated += 1;
    }
  }

  let reactionsUpserted = 0;
  for (const item of DEMO_REACTIONS) {
    const post = postsBySlug.get(item.postSlug);
    const user = usersByUsername.get(item.username);
    if (!post || !user) continue;

    await Reaction.updateOne(
      { postId: post._id, userId: user._id, type: "like" },
      { $setOnInsert: { postId: post._id, userId: user._id, type: "like" } },
      { upsert: true },
    );
    reactionsUpserted += 1;
  }

  console.log(
    `Interacciones listas: ${commentsCreated} comentarios nuevos, ${reactionsUpserted} reacciones verificadas`,
  );
}

async function run() {
  for (const key of [
    "MONGODB_URI",
    "ADMIN_EMAIL",
    "ADMIN_NAME",
    "ADMIN_USERNAME",
    "ADMIN_PASSWORD",
  ]) {
    if (!process.env[key]) throw new Error(`Falta ${key} en backend/.env`);
  }
  if (process.env.ADMIN_PASSWORD.length < 12) {
    throw new Error("ADMIN_PASSWORD debe tener al menos 12 caracteres");
  }
  try {
    await connectDB();
    await seedAdmin();
    const categoriesMap = await seedCategories();
    const { usersByUsername, blogsByUsername } = await seedAuthorsAndBlogs();
    const postsBySlug = await seedPosts(
      categoriesMap,
      usersByUsername,
      blogsByUsername,
    );
    await seedCommentsAndReactions(postsBySlug, usersByUsername);
    console.log("Seed completado correctamente");
  } finally {
    await mongoose.disconnect();
  }
}

run().catch((error) => {
  console.error("No se pudo completar el seed:", error.message);
  process.exitCode = 1;
});

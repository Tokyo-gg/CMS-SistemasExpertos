import { Blog, BLOG_STATUS } from "../models/Blog.js";
import { User, USER_STATUS } from "../models/User.js";
import { Post, POST_STATUS } from "../models/Post.js";
import { Category, CATEGORY_STATUS } from "../models/Category.js";
import { Follow } from "../models/Follow.js";
import { Reaction } from "../models/Reaction.js";
import { AppError } from "../utils/AppError.js";
import { toSlug } from "../utils/slug.js";

const ALLOWED_FIELDS = ["name", "description", "slug", "logoUrl", "coverUrl"];

function escapeXml(value = "") {
  return String(value ?? "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
    .replace(/[&<>"']/g, (c) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&apos;",
    }[c]));
}

function plainSummary(text = "", maxLen = 240) {
  const clean = String(text || "")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/^[#>*\-\d.\s]+/gm, "")
    .replace(/[*_~]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (clean.length <= maxLen) return clean;
  const cut = clean.slice(0, maxLen);
  const lastSpace = cut.lastIndexOf(" ");
  return (lastSpace > 40 ? cut.slice(0, lastSpace) : cut).trim() + "…";
}

function safeOrigin(raw = "") {
  try {
    const u = new URL(raw);
    if (u.protocol === "http:" || u.protocol === "https:") {
      return u.origin;
    }
  } catch {}
  return "http://localhost:3000";
}

export async function listPublicBlogs({ limit = 6 } = {}) {
  const l = Math.min(Math.max(parseInt(limit) || 6, 1), 24);
  const [activeUsers, hiddenCats] = await Promise.all([
    User.find({ status: USER_STATUS.ACTIVE }).distinct("_id"),
    Category.find({ status: { $ne: CATEGORY_STATUS.ACTIVE } }).distinct("_id"),
  ]);

  const blogs = await Blog.find({
    status: BLOG_STATUS.ACTIVE,
    ownerId: { $in: activeUsers },
  })
    .populate({
      path: "ownerId",
      select: "name username bio avatarUrl",
    })
    .sort({ createdAt: -1 });

  const blogIds = blogs.map((b) => b._id);
  const [counts, followCounts] = blogIds.length
    ? await Promise.all([
        Post.aggregate([
          {
            $match: {
              blogId: { $in: blogIds },
              status: POST_STATUS.PUBLISHED,
              categoryId: { $nin: hiddenCats },
            },
          },
          {
            $group: {
              _id: "$blogId",
              postsCount: { $sum: 1 },
              latestPublishedAt: { $max: "$publishedAt" },
            },
          },
        ]),
        Follow.aggregate([
          { $match: { blogId: { $in: blogIds }, followerId: { $in: activeUsers } } },
          { $group: { _id: "$blogId", followersCount: { $sum: 1 } } },
        ]),
      ])
    : [[], []];

  const statsMap = new Map(counts.map((c) => [String(c._id), c]));
  const followMap = new Map(followCounts.map((f) => [String(f._id), f.followersCount]));

  const serialized = blogs
    .filter((b) => b.ownerId)
    .map((b) => {
      const owner = b.ownerId;
      const stat = statsMap.get(String(b._id));
      const item = b.toJSON();
      delete item.ownerId;
      return {
        ...item,
        postsCount: stat?.postsCount || 0,
        followersCount: followMap.get(String(b._id)) || 0,
        latestPublishedAt: stat?.latestPublishedAt || null,
        owner: {
          _id: owner._id,
          name: owner.name,
          username: owner.username,
          bio: owner.bio,
          avatarUrl: owner.avatarUrl,
        },
      };
    })
    .sort((a, b) => {
      if (b.postsCount !== a.postsCount) return b.postsCount - a.postsCount;
      const tA = a.latestPublishedAt ? new Date(a.latestPublishedAt).getTime() : 0;
      const tB = b.latestPublishedAt ? new Date(b.latestPublishedAt).getTime() : 0;
      if (tB !== tA) return tB - tA;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

  return {
    items: serialized.slice(0, l),
    total: serialized.length,
  };
}

export async function createBlog(ownerId, data = {}) {
  if (await Blog.exists({ ownerId })) {
    throw new AppError("Ya tienes un blog creado", 409);
  }

  const fields = {};
  for (const field of ALLOWED_FIELDS) {
    if (data[field] !== undefined) {
      if (typeof data[field] !== "string") {
        throw new AppError(`El campo "${field}" debe ser texto`, 400);
      }
      fields[field] = data[field];
    }
  }

  if (!fields.name)
    throw new AppError("El nombre del blog es obligatorio", 400);

  fields.slug = toSlug(fields.slug || fields.name);
  if (!fields.slug)
    throw new AppError("No se pudo generar un slug válido", 400);

  return Blog.create({ ...fields, ownerId });
}

export async function getPublicBlog(slug) {
  const blog = await Blog.findOne({
    slug: toSlug(slug),
    status: BLOG_STATUS.ACTIVE,
  }).populate({
    path: "ownerId",
    select: "name username bio avatarUrl",
    match: { status: USER_STATUS.ACTIVE },
  });

  if (!blog || !blog.ownerId) throw new AppError("Blog no encontrado", 404);
  const owner = blog.ownerId;
  const [inactiveUsers, hiddenCats] = await Promise.all([
    User.find({ status: { $ne: USER_STATUS.ACTIVE } }).distinct("_id"),
    Category.find({ status: { $ne: CATEGORY_STATUS.ACTIVE } }).distinct("_id"),
  ]);

  const [followersCount, blogPosts] = await Promise.all([
    Follow.countDocuments({ blogId: blog._id, followerId: { $nin: inactiveUsers } }),
    Post.find({
      blogId: blog._id,
      status: POST_STATUS.PUBLISHED,
      categoryId: { $nin: hiddenCats },
    })
      .select("_id viewsCount categoryId")
      .lean(),
  ]);

  const categoryCounts = new Map();
  for (const p of blogPosts) {
    const key = String(p.categoryId);
    categoryCounts.set(key, (categoryCounts.get(key) || 0) + 1);
  }
  const blogCategories = categoryCounts.size
    ? await Category.find({ _id: { $in: [...categoryCounts.keys()] } }).select("name slug").lean()
    : [];

  const postIds = blogPosts.map((p) => p._id);
  const likesCount = postIds.length
    ? await Reaction.countDocuments({ postId: { $in: postIds } })
    : 0;
  const viewsCount = blogPosts.reduce((sum, p) => sum + (p.viewsCount || 0), 0);

  const result = blog.toJSON();
  delete result.ownerId;
  result.followersCount = followersCount;
  result.stats = {
    postsCount: blogPosts.length,
    followersCount,
    likesCount,
    viewsCount,
  };
  result.categories = blogCategories
    .map((c) => ({ name: c.name, slug: c.slug, count: categoryCounts.get(String(c._id)) || 0 }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "es"));
  result.owner = {
    _id: owner._id,
    name: owner.name,
    username: owner.username,
    bio: owner.bio,
    avatarUrl: owner.avatarUrl,
  };
  return result;
}

export async function getPublicBlogRss(slug, rawOrigin = "") {
  const blog = await Blog.findOne({
    slug: toSlug(slug),
    status: BLOG_STATUS.ACTIVE,
  })
    .select("name slug description updatedAt ownerId")
    .populate({
      path: "ownerId",
      select: "_id",
      match: { status: USER_STATUS.ACTIVE },
    })
    .lean();

  if (!blog || !blog.ownerId) throw new AppError("Blog no encontrado", 404);

  const origin = safeOrigin(rawOrigin);
  const hiddenCats = await Category.find({
    status: { $ne: CATEGORY_STATUS.ACTIVE },
  }).distinct("_id");

  const posts = await Post.find({
    blogId: blog._id,
    status: POST_STATUS.PUBLISHED,
    categoryId: { $nin: hiddenCats },
  })
    .select("title slug excerpt content publishedAt categoryId")
    .sort({ publishedAt: -1, _id: -1 })
    .limit(20)
    .populate("categoryId", "name")
    .lean();

  const blogLink = `${origin}/blog.html?slug=${encodeURIComponent(blog.slug)}`;
  const feedLink = `${origin}/api/blogs/${encodeURIComponent(blog.slug)}/rss.xml`;
  const lastDate = posts[0]?.publishedAt
    ? new Date(posts[0].publishedAt).toUTCString()
    : new Date(blog.updatedAt || Date.now()).toUTCString();

  const itemsXml = posts
    .map((p) => {
      const postUrl = `${origin}/post.html?slug=${encodeURIComponent(p.slug)}`;
      const summary = p.excerpt ? p.excerpt.trim() : plainSummary(p.content, 240);
      const pubDate = new Date(p.publishedAt || Date.now()).toUTCString();
      const catTag = p.categoryId?.name
        ? `<category>${escapeXml(p.categoryId.name)}</category>`
        : "";
      return (
        "<item>" +
        `<title>${escapeXml(p.title)}</title>` +
        `<link>${escapeXml(postUrl)}</link>` +
        `<guid isPermaLink="true">${escapeXml(postUrl)}</guid>` +
        `<pubDate>${escapeXml(pubDate)}</pubDate>` +
        `<description>${escapeXml(summary)}</description>` +
        catTag +
        "</item>"
      );
    })
    .join("");

  return (
    '<?xml version="1.0" encoding="UTF-8"?>' +
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">' +
    "<channel>" +
    `<title>${escapeXml(blog.name)} · Punto</title>` +
    `<link>${escapeXml(blogLink)}</link>` +
    `<description>${escapeXml(blog.description || `Publicaciones de ${blog.name} en Punto.`)}</description>` +
    "<language>es</language>" +
    `<lastBuildDate>${escapeXml(lastDate)}</lastBuildDate>` +
    `<atom:link href="${escapeXml(feedLink)}" rel="self" type="application/rss+xml"/>` +
    itemsXml +
    "</channel>" +
    "</rss>"
  );
}

export async function getMyBlog(ownerId) {
  const blog = await Blog.findOne({ ownerId });
  if (!blog) throw new AppError("Todavía no tienes un blog", 404);
  return blog;
}

export async function updateBlog(blogId, userId, data = {}) {
  const blog = await Blog.findById(blogId);
  if (!blog) throw new AppError('Blog no encontrado', 404);

  if (!blog.ownerId.equals(userId)) {
    throw new AppError('No tienes permiso para modificar este blog', 403);
  }

  const updates = {};
  for (const field of ALLOWED_FIELDS) {
    if (data[field] !== undefined) {
      if (typeof data[field] !== 'string') {
        throw new AppError(`El campo "${field}" debe ser texto`, 400);
      }
      updates[field] = data[field];
    }
  }

  if (updates.slug !== undefined) {
    if (toSlug(updates.slug) !== blog.slug) {
      throw new AppError('La dirección del blog no se puede cambiar', 409);
    }
    delete updates.slug;
  }

  if (Object.keys(updates).length === 0) {
    throw new AppError('No hay campos válidos para actualizar', 400);
  }

  blog.set(updates);
  return blog.save();
}
import crypto from "crypto";
import mongoose from "mongoose";
import { Comment, COMMENT_STATUS } from "../models/Comment.js";
import { Reaction } from "../models/Reaction.js";
import { Follow } from "../models/Follow.js";
import { textFilter } from "../utils/search.js";
import { Post, POST_STATUS } from "../models/Post.js";
import { Blog, BLOG_STATUS } from "../models/Blog.js";
import { User, USER_STATUS } from "../models/User.js";
import { Category, CATEGORY_STATUS } from "../models/Category.js";
import { AppError } from "../utils/AppError.js";
import { toSlug } from "../utils/slug.js";

const MIN_CONTENT_TO_PUBLISH = 50;
const FIELDS = ["title", "excerpt", "content", "coverUrl"];
export const STATUS_ALIASES = { borrador: "draft", publicado: "published", archivado: "archived" };

function normalizeTags(tags) {
  if (tags === undefined) return [];
  if (!Array.isArray(tags) || tags.some((t) => typeof t !== "string")) {
    throw new AppError("Las etiquetas deben ser una lista de textos", 400);
  }
  const clean = [...new Set(tags.map((t) => toSlug(t)).filter(Boolean))];
  if (clean.length > 10) throw new AppError("Máximo 10 etiquetas", 400);
  return clean;
}

export async function createPost(user, data = {}) {
  const blog = await Blog.findOne({ ownerId: user._id });
  if (!blog) throw new AppError("Primero debes crear tu blog", 400);

  const fields = {};
  for (const f of FIELDS) {
    if (data[f] !== undefined) {
      if (typeof data[f] !== "string")
        throw new AppError(`El campo "${f}" debe ser texto`, 400);
      fields[f] = data[f];
    }
  }
  if (!fields.title) throw new AppError("El título es obligatorio", 400);

  if (typeof data.categoryId !== "string") throw new AppError("La categoría es obligatoria", 400);

  const category = await Category.findOne({
    _id: data.categoryId,
    status: CATEGORY_STATUS.ACTIVE,
  });
  if (!category)
    throw new AppError("La categoría no existe o está inactiva", 400);

  const slug = `${toSlug(fields.title) || "articulo"}-${crypto.randomBytes(2).toString("hex")}`;

  return Post.create({
    ...fields,
    slug,
    categoryId: category._id,
    tags: normalizeTags(data.tags),
    blogId: blog._id,
    authorId: user._id,
    status: POST_STATUS.DRAFT,
  });
}

export async function listMyPosts(
  userId,
  { status, q, page = 1, limit = 10 } = {},
) {
  const filter = { authorId: userId, ...textFilter(q, ["title"]) };

  const st = STATUS_ALIASES[status] ?? status;
  if (Object.values(POST_STATUS).includes(st)) filter.status = st;

  const p = Math.max(parseInt(page) || 1, 1);
  const l = Math.min(Math.max(parseInt(limit) || 10, 1), 50);

  const [items, total] = await Promise.all([
    Post.find(filter)
      .sort({ updatedAt: -1 })
      .skip((p - 1) * l)
      .limit(l)
      .populate("categoryId", "name slug"),
    Post.countDocuments(filter),
  ]);

  return {
    items,
    pagination: { page: p, limit: l, total, totalPages: Math.ceil(total / l) },
  };
}

export async function setPublished(postId, userId, published = true) {
  if (typeof published !== "boolean")
    throw new AppError('"published" debe ser true o false', 400);

  const post = await Post.findById(postId);
  if (!post) throw new AppError("Publicación no encontrada", 404);
  if (!post.authorId.equals(userId))
    throw new AppError(
      "No tienes permiso para modificar esta publicación",
      403,
    );

  if (post.status === POST_STATUS.ARCHIVED)
    throw new AppError("Una publicación archivada no se puede publicar", 409);

  if (published) {
    if (!post.title || post.content.length < MIN_CONTENT_TO_PUBLISH) {
      throw new AppError(
        `Para publicar necesitas título y al menos ${MIN_CONTENT_TO_PUBLISH} caracteres de contenido`,
        400,
      );
    }
    post.status = POST_STATUS.PUBLISHED;
    if (!post.publishedAt) post.publishedAt = new Date();
  } else {
    post.status = POST_STATUS.DRAFT;
  }
  return post.save();
}

const param = (v, name) => {
  if (v === undefined || v === "") return undefined;
  if (typeof v !== "string")
    throw new AppError(`El parámetro "${name}" no es válido`, 400);
  return v.trim();
};

export const PUBLIC_POPULATE = [
  {
    path: "authorId",
    select: "name username bio avatarUrl",
    match: { status: USER_STATUS.ACTIVE },
  },
  {
    path: "blogId",
    select: "name slug",
    match: { status: BLOG_STATUS.ACTIVE },
  },
  {
    path: "categoryId",
    select: "name slug",
    match: { status: CATEGORY_STATUS.ACTIVE },
  },
];

function estimateReadingMinutes(content = "") {
  const words = String(content || "").trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 200));
}

export async function getEngagementMaps(postIds) {
  if (!postIds.length) {
    return { likesMap: new Map(), commentsMap: new Map() };
  }
  const [likes, comments] = await Promise.all([
    Reaction.aggregate([
      { $match: { postId: { $in: postIds } } },
      { $group: { _id: "$postId", count: { $sum: 1 } } },
    ]),
    Comment.aggregate([
      { $match: { postId: { $in: postIds }, status: COMMENT_STATUS.VISIBLE } },
      { $group: { _id: "$postId", count: { $sum: 1 } } },
    ]),
  ]);
  return {
    likesMap: new Map(likes.map((r) => [String(r._id), r.count])),
    commentsMap: new Map(comments.map((c) => [String(c._id), c.count])),
  };
}

export function serializePublicPost(doc, likesMap, commentsMap) {
  const obj = doc.toJSON();
  const readingMinutes = estimateReadingMinutes(obj.content);
  delete obj.content;
  const key = String(obj._id);
  return {
    ...obj,
    viewsCount: obj.viewsCount || 0,
    readingMinutes,
    likesCount: likesMap.get(key) || 0,
    commentsCount: commentsMap.get(key) || 0,
  };
}

export async function listPublicPosts(query = {}, viewerId = null) {
  const q = param(query.q, "q");
  const category = param(query.category, "category");
  const tag = param(query.tag, "tag");
  const author = param(query.author, "author");
  const blogId = param(query.blogId, "blogId");
  const sort = param(query.sort, "sort") || "recent";
  const followingOnly = param(query.following, "following") === "true";
  if (blogId && !mongoose.isValidObjectId(blogId))
    throw new AppError('El parámetro "blogId" no es válido', 400);
  const p = Math.max(parseInt(query.page) || 1, 1);
  const l = Math.min(Math.max(parseInt(query.limit) || 9, 1), 50);

  const empty = {
    items: [],
    pagination: { page: p, limit: l, total: 0, totalPages: 0 },
  };

  const filter = { status: POST_STATUS.PUBLISHED };

  const [hiddenUsers, hiddenBlogs, hiddenCats] = await Promise.all([
    User.find({ status: { $ne: USER_STATUS.ACTIVE } }).distinct("_id"),
    Blog.find({ status: { $ne: BLOG_STATUS.ACTIVE } }).distinct("_id"),
    Category.find({ status: { $ne: CATEGORY_STATUS.ACTIVE } }).distinct("_id"),
  ]);
  filter.blogId = { $nin: hiddenBlogs };
  if (followingOnly) {
    if (!viewerId) return empty;
    const followedBlogs = await Follow.find({ followerId: viewerId }).distinct("blogId");
    if (!followedBlogs.length) return empty;
    filter.blogId.$in = followedBlogs;
  }
  if (blogId) filter.blogId.$eq = new mongoose.Types.ObjectId(blogId);

  if (category) {
    const cat = await Category.findOne({
      slug: toSlug(category),
      status: CATEGORY_STATUS.ACTIVE,
    });
    if (!cat) return empty;
    filter.categoryId = cat._id;
  } else {
    filter.categoryId = { $nin: hiddenCats };
  }

  if (author) {
    const user = await User.findOne({
      username: author.toLowerCase(),
      status: USER_STATUS.ACTIVE,
    });
    if (!user) return empty;
    filter.authorId = user._id;
  } else {
    filter.authorId = { $nin: hiddenUsers };
  }

  if (tag) filter.tags = toSlug(tag);
  Object.assign(filter, textFilter(q, ["title", "excerpt"]));

  if (sort === "popular" || sort === "discussed") {
    const candidates = await Post.find(filter)
      .select("_id publishedAt")
      .sort({ publishedAt: -1, _id: -1 })
      .lean();
    const total = candidates.length;
    if (!total) return empty;

    const allIds = candidates.map((c) => c._id);
    const { likesMap, commentsMap } = await getEngagementMaps(allIds);
    const primaryMap = sort === "popular" ? likesMap : commentsMap;

    candidates.sort((a, b) => {
      const diff = (primaryMap.get(String(b._id)) || 0) - (primaryMap.get(String(a._id)) || 0);
      if (diff !== 0) return diff;
      const tA = a.publishedAt ? new Date(a.publishedAt).getTime() : 0;
      const tB = b.publishedAt ? new Date(b.publishedAt).getTime() : 0;
      return tB - tA;
    });

    const pageIds = candidates.slice((p - 1) * l, p * l).map((c) => c._id);
    const docs = pageIds.length
      ? await Post.find({ _id: { $in: pageIds } }).populate(PUBLIC_POPULATE)
      : [];
    const byId = new Map(docs.map((d) => [String(d._id), d]));
    const items = pageIds
      .map((id) => byId.get(String(id)))
      .filter(Boolean)
      .map((doc) => serializePublicPost(doc, likesMap, commentsMap));

    return {
      items,
      pagination: { page: p, limit: l, total, totalPages: Math.ceil(total / l) },
    };
  }

  const sortOrder =
    sort === "views"
      ? { viewsCount: -1, publishedAt: -1, _id: -1 }
      : sort === "oldest" || sort === "publishedAt"
        ? { publishedAt: 1, _id: 1 }
        : { publishedAt: -1, _id: -1 };

  const [docs, total] = await Promise.all([
    Post.find(filter)
      .sort(sortOrder)
      .skip((p - 1) * l)
      .limit(l)
      .populate(PUBLIC_POPULATE),
    Post.countDocuments(filter),
  ]);

  const { likesMap, commentsMap } = await getEngagementMaps(docs.map((d) => d._id));
  const items = docs.map((doc) => serializePublicPost(doc, likesMap, commentsMap));

  return {
    items,
    pagination: { page: p, limit: l, total, totalPages: Math.ceil(total / l) },
  };
}

const VIEW_WINDOW_MS = 30 * 60 * 1000;
const recentViews = new Map();

function shouldCountView(postId, viewerKey) {
  if (!viewerKey) return true;
  const now = Date.now();
  if (recentViews.size > 5000) {
    for (const [k, exp] of recentViews) {
      if (exp <= now) recentViews.delete(k);
    }
  }
  const key = `${postId}:${viewerKey}`;
  const exp = recentViews.get(key);
  if (exp && exp > now) return false;
  recentViews.set(key, now + VIEW_WINDOW_MS);
  return true;
}

export async function getPublicPost(slug, viewer = {}) {
  const post = await Post.findOne({
    slug: toSlug(slug),
    status: POST_STATUS.PUBLISHED,
  }).populate(PUBLIC_POPULATE);

  if (!post || !post.authorId || !post.blogId || !post.categoryId) {
    throw new AppError("Publicación no encontrada", 404);
  }

  const isAuthor = viewer.userId && post.authorId._id.equals(viewer.userId);
  const viewerKey = viewer.userId ? `u:${viewer.userId}` : (viewer.ip ? `ip:${viewer.ip}` : "");
  const countIt = !isAuthor && shouldCountView(String(post._id), viewerKey);
  const result = post.toJSON();

  if (countIt) {
    await Post.updateOne(
      { _id: post._id },
      { $inc: { viewsCount: 1 } },
      { timestamps: false },
    );
    result.viewsCount = (result.viewsCount || 0) + 1;
  } else {
    result.viewsCount = result.viewsCount || 0;
  }
  return result;
}

async function findOwnedPost(postId, userId) {
  const post = await Post.findById(postId);
  if (!post) throw new AppError("Publicación no encontrada", 404);
  if (!post.authorId.equals(userId))
    throw new AppError(
      "No tienes permiso para modificar esta publicación",
      403,
    );
  return post;
}

export async function getMyPost(postId, userId) {
  const post = await Post.findOne({ _id: postId, authorId: userId }).populate(
    "categoryId",
    "name slug",
  );
  if (!post) throw new AppError("Publicación no encontrada", 404);
  return post;
}

export async function updatePost(postId, userId, data = {}) {
  const post = await findOwnedPost(postId, userId);
  if (post.status === POST_STATUS.ARCHIVED)
    throw new AppError("Una publicación archivada no se puede editar", 409);

  for (const f of FIELDS) {
    if (data[f] !== undefined) {
      if (typeof data[f] !== "string")
        throw new AppError(`El campo "${f}" debe ser texto`, 400);
      post[f] = data[f];
    }
  }

  if (data.categoryId !== undefined) {
    if (typeof data.categoryId !== "string")
      throw new AppError("Categoría inválida", 400);
    const category = await Category.findOne({
      _id: data.categoryId,
      status: CATEGORY_STATUS.ACTIVE,
    });
    if (!category)
      throw new AppError("La categoría no existe o está inactiva", 400);
    post.categoryId = category._id;
  }

  if (data.tags !== undefined) post.tags = normalizeTags(data.tags);

  if (
    post.status === POST_STATUS.PUBLISHED &&
    post.content.length < MIN_CONTENT_TO_PUBLISH
  )
    throw new AppError(
      `Una publicación publicada necesita al menos ${MIN_CONTENT_TO_PUBLISH} caracteres de contenido`,
      400,
    );

  return post.save();
}

export async function archivePost(postId, userId) {
  const post = await findOwnedPost(postId, userId);
  if (post.status !== POST_STATUS.ARCHIVED) {
    post.status = POST_STATUS.ARCHIVED;
    await post.save();
  }
  return post;
}

export async function getMyStats(userId) {
  const posts = await Post.find({ authorId: userId }).select("status viewsCount");
  const ids = posts.map((p) => p._id);
  const [comments, reactions] = await Promise.all([
    Comment.countDocuments({ postId: { $in: ids }, status: COMMENT_STATUS.VISIBLE }),
    Reaction.countDocuments({ postId: { $in: ids } }),
  ]);
  const views = posts.reduce((sum, p) => sum + (p.viewsCount || 0), 0);
  return {
    posts: posts.filter((p) => p.status !== POST_STATUS.ARCHIVED).length,
    drafts: posts.filter((p) => p.status === POST_STATUS.DRAFT).length,
    comments,
    reactions,
    views,
  };
}

export async function findPublicPostById(postId) {
  const post = await Post.findOne({ _id: postId, status: POST_STATUS.PUBLISHED }).populate(PUBLIC_POPULATE);
  if (!post || !post.authorId || !post.blogId || !post.categoryId) {
    throw new AppError('Publicación no encontrada', 404);
  }
  return post;
}

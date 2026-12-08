import { Blog, BLOG_STATUS } from "../models/Blog.js";
import { User, USER_STATUS } from "../models/User.js";
import { Post, POST_STATUS } from "../models/Post.js";
import { Category, CATEGORY_STATUS } from "../models/Category.js";
import { Follow } from "../models/Follow.js";
import { AppError } from "../utils/AppError.js";
import { toSlug } from "../utils/slug.js";

const ALLOWED_FIELDS = ["name", "description", "slug", "logoUrl", "coverUrl"];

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
  const inactiveUsers = await User.find({ status: { $ne: USER_STATUS.ACTIVE } }).distinct("_id");
  const followersCount = await Follow.countDocuments({ blogId: blog._id, followerId: { $nin: inactiveUsers } });
  const result = blog.toJSON();
  delete result.ownerId;
  result.followersCount = followersCount;
  result.owner = {
    _id: owner._id,
    name: owner.name,
    username: owner.username,
    bio: owner.bio,
    avatarUrl: owner.avatarUrl,
  };
  return result;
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
import { User, USER_STATUS, USER_ROLES } from "../models/User.js";
import { Post, POST_STATUS } from "../models/Post.js";
import { Category } from "../models/Category.js";
import { Blog, BLOG_STATUS } from "../models/Blog.js";
import { Comment, COMMENT_STATUS } from "../models/Comment.js";
import { textFilter } from "../utils/search.js";
import { STATUS_ALIASES } from "./post.service.js";
import { AppError } from "../utils/AppError.js";
import { toSlug } from "../utils/slug.js";

const audit = (admin, action, target) =>
  console.info(
    `[admin] ${new Date().toISOString()} admin=${admin._id} action=${action} target=${target}`,
  );

const paging = ({ page, limit } = {}) => ({
  p: Math.max(parseInt(page) || 1, 1),
  l: Math.min(Math.max(parseInt(limit) || 20, 1), 50),
});

const result = (items, total, p, l) => ({
  items,
  pagination: { page: p, limit: l, total, totalPages: Math.ceil(total / l) },
});

export async function listUsers(query = {}) {
  const { p, l } = paging(query);
  const filter = textFilter(query.q, ["name", "username", "email"]);
  if (Object.values(USER_STATUS).includes(query.status))
    filter.status = query.status;
  if (Object.values(USER_ROLES).includes(query.role)) filter.role = query.role;

  const [items, total] = await Promise.all([
    User.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((p - 1) * l)
      .limit(l),
    User.countDocuments(filter),
  ]);
  return result(items, total, p, l);
}

export async function setUserStatus(admin, userId, status) {
  if (!Object.values(USER_STATUS).includes(status)) {
    throw new AppError(
      `El estado debe ser: ${Object.values(USER_STATUS).join(", ")}`,
      400,
    );
  }

  const target = await User.findById(userId);
  if (!target) throw new AppError("Usuario no encontrado", 404);
  if (target.role === USER_ROLES.ADMIN) {
    throw new AppError(
      "No se puede cambiar el estado de un administrador",
      403,
    );
  }

  const user = await User.findByIdAndUpdate(
    userId,
    { status },
    { new: true, runValidators: true },
  );
  audit(admin, `user.status=${status}`, userId);
  return user;
}

export async function listAllPosts(query = {}) {
  const { p, l } = paging(query);
  const filter = textFilter(query.q, ["title", "slug"]);
  const st = STATUS_ALIASES[query.status] ?? query.status;
  if (Object.values(POST_STATUS).includes(st)) filter.status = st;

  const [items, total] = await Promise.all([
    Post.find(filter)
      .select("-content")
      .sort({ updatedAt: -1, _id: -1 })
      .skip((p - 1) * l)
      .limit(l)
      .populate([
        { path: "authorId", select: "name username" },
        { path: "categoryId", select: "name slug" },
      ]),
    Post.countDocuments(filter),
  ]);
  return result(items, total, p, l);
}

export async function setPostStatus(admin, postId, status) {
  const st = STATUS_ALIASES[status] ?? status;
  if (![POST_STATUS.ARCHIVED, POST_STATUS.DRAFT].includes(st)) {
    throw new AppError('El estado debe ser "archived" o "draft"', 400);
  }

  const post = await Post.findByIdAndUpdate(
    postId,
    { status: st },
    { new: true, runValidators: true },
  );
  if (!post) throw new AppError("Publicación no encontrada", 404);
  audit(admin, `post.status=${st}`, postId);
  return post;
}

export async function listAllCategories(query = {}) {
  return Category.find(textFilter(query.q, ["name", "slug"])).sort({ name: 1 });
}

export async function getStats() {
  const [users, blogs, posts] = await Promise.all([
    User.countDocuments(),
    Blog.countDocuments(),
    Post.countDocuments(),
  ]);
  return { users, blogs, posts };
}

async function listModel(Model, filter, populate, query) {
  const { p, l } = paging(query);
  const [items, total] = await Promise.all([
    Model.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((p - 1) * l)
      .limit(l)
      .populate(populate),
    Model.countDocuments(filter),
  ]);
  return result(items, total, p, l);
}

async function setStatus(admin, Model, allowed, id, status, notFound) {
  if (!Object.values(allowed).includes(status)) {
    throw new AppError(`El estado debe ser: ${Object.values(allowed).join(", ")}`, 400);
  }
  const doc = await Model.findByIdAndUpdate(id, { status }, { new: true, runValidators: true });
  if (!doc) throw new AppError(notFound, 404);
  audit(admin, `${Model.modelName.toLowerCase()}.status=${status}`, id);
  return doc;
}

export const listBlogs = (query = {}) =>
  listModel(Blog, textFilter(query.q, ["name", "slug"]), { path: "ownerId", select: "name username" }, query);

export const setBlogStatus = (admin, id, status) =>
  setStatus(admin, Blog, BLOG_STATUS, id, status, "Blog no encontrado");

export const listComments = (query = {}) =>
  listModel(Comment, textFilter(query.q, ["body"]), { path: "authorId", select: "name username" }, query);

export const setCommentStatus = (admin, id, status) =>
  setStatus(admin, Comment, COMMENT_STATUS, id, status, "Comentario no encontrado");

async function assertFreeCategoryName(name, ownId) {
  const wanted = toSlug(name);
  const others = await Category.find({ _id: { $ne: ownId } }).select("name");
  if (others.some((c) => toSlug(c.name) === wanted)) {
    throw new AppError("Ya existe una categoría con ese nombre", 409);
  }
}

export async function createCategory(admin, data = {}) {
  if (typeof data.name !== "string" || !data.name.trim()) {
    throw new AppError("El nombre de la categoría es obligatorio", 400);
  }
  if (data.description !== undefined && typeof data.description !== "string") {
    throw new AppError("La descripción debe ser texto", 400);
  }
  const slug = toSlug(data.name);
  if (!slug) throw new AppError("Nombre inválido", 400);
  await assertFreeCategoryName(data.name);

  const category = await Category.create({
    name: data.name,
    slug,
    description: data.description,
  });
  audit(admin, "category.create", category._id);
  return category;
}

export async function updateCategory(admin, categoryId, data = {}) {
  const category = await Category.findById(categoryId);
  if (!category) throw new AppError("Categoría no encontrada", 404);

  if (typeof data.name === "string") {
    const wanted = toSlug(data.name);
    if (!wanted) throw new AppError("Nombre inválido", 400);
    if (wanted !== toSlug(category.name)) {
      await assertFreeCategoryName(data.name, category._id);
    }
  }

  for (const f of ["name", "description", "status"]) {
    if (data[f] !== undefined) {
      if (typeof data[f] !== "string")
        throw new AppError(`El campo "${f}" debe ser texto`, 400);
      category[f] = data[f];
    }
  }

  await category.save();
  audit(admin, "category.update", categoryId);
  return category;
}

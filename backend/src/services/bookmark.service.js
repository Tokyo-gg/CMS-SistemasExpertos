import { Bookmark } from "../models/Bookmark.js";
import { Post, POST_STATUS } from "../models/Post.js";
import { User, USER_STATUS } from "../models/User.js";
import { Blog, BLOG_STATUS } from "../models/Blog.js";
import { Category, CATEGORY_STATUS } from "../models/Category.js";
import {
  findPublicPostById,
  PUBLIC_POPULATE,
  getEngagementMaps,
  serializePublicPost,
} from "./post.service.js";

export async function getBookmarkStatus(postId, userId) {
  await findPublicPostById(postId);
  if (!userId) return { saved: false };
  const exists = await Bookmark.exists({ userId, postId });
  return { saved: Boolean(exists) };
}

export async function addBookmark(postId, userId) {
  await findPublicPostById(postId);
  try {
    await Bookmark.findOneAndUpdate(
      { userId, postId },
      { $setOnInsert: { userId, postId } },
      { upsert: true },
    );
  } catch (err) {
    if (err?.code !== 11000) throw err;
  }
  return { saved: true };
}

export async function removeBookmark(postId, userId) {
  await Bookmark.deleteOne({ userId, postId });
  return { saved: false };
}

export async function listMyBookmarks(userId, { page = 1, limit = 12 } = {}) {
  const p = Math.max(parseInt(page) || 1, 1);
  const l = Math.min(Math.max(parseInt(limit) || 12, 1), 50);

  const records = await Bookmark.find({ userId })
    .sort({ createdAt: -1, _id: -1 })
    .select("postId createdAt")
    .lean();

  if (!records.length) {
    return {
      items: [],
      pagination: { page: p, limit: l, total: 0, totalPages: 0 },
    };
  }

  const [hiddenUsers, hiddenBlogs, hiddenCats] = await Promise.all([
    User.find({ status: { $ne: USER_STATUS.ACTIVE } }).distinct("_id"),
    Blog.find({ status: { $ne: BLOG_STATUS.ACTIVE } }).distinct("_id"),
    Category.find({ status: { $ne: CATEGORY_STATUS.ACTIVE } }).distinct("_id"),
  ]);

  const savedIds = records.map((r) => r.postId);
  const visibleIds = await Post.find({
    _id: { $in: savedIds },
    status: POST_STATUS.PUBLISHED,
    authorId: { $nin: hiddenUsers },
    blogId: { $nin: hiddenBlogs },
    categoryId: { $nin: hiddenCats },
  }).distinct("_id");

  const visibleSet = new Set(visibleIds.map((id) => String(id)));
  const ordered = records.filter((r) => visibleSet.has(String(r.postId)));
  const total = ordered.length;
  const pageRecords = ordered.slice((p - 1) * l, p * l);
  const pageIds = pageRecords.map((r) => r.postId);

  const docs = pageIds.length
    ? await Post.find({ _id: { $in: pageIds } }).populate(PUBLIC_POPULATE)
    : [];
  const byId = new Map(docs.map((d) => [String(d._id), d]));
  const { likesMap, commentsMap } = await getEngagementMaps(pageIds);

  const items = pageRecords
    .map((r) => {
      const doc = byId.get(String(r.postId));
      if (!doc) return null;
      return {
        ...serializePublicPost(doc, likesMap, commentsMap),
        savedAt: r.createdAt,
      };
    })
    .filter(Boolean);

  return {
    items,
    pagination: { page: p, limit: l, total, totalPages: Math.ceil(total / l) },
  };
}

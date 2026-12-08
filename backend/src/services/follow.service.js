import { Follow } from "../models/Follow.js";
import { Blog, BLOG_STATUS } from "../models/Blog.js";
import { User, USER_STATUS } from "../models/User.js";
import { AppError } from "../utils/AppError.js";

async function findActiveBlogById(blogId) {
  const blog = await Blog.findOne({ _id: blogId, status: BLOG_STATUS.ACTIVE }).populate({
    path: "ownerId",
    select: "_id status",
    match: { status: USER_STATUS.ACTIVE },
  });
  if (!blog || !blog.ownerId) {
    throw new AppError("Blog no encontrado", 404);
  }
  return blog;
}

async function countActiveFollowers(blogId) {
  const inactiveUsers = await User.find({ status: { $ne: USER_STATUS.ACTIVE } }).distinct("_id");
  return Follow.countDocuments({ blogId, followerId: { $nin: inactiveUsers } });
}

export async function getFollowStatus(blogId, userId) {
  await findActiveBlogById(blogId);
  const [followersCount, existing] = await Promise.all([
    countActiveFollowers(blogId),
    userId ? Follow.exists({ followerId: userId, blogId }) : null,
  ]);
  return { followersCount, following: Boolean(existing) };
}

export async function followBlog(blogId, userId) {
  const blog = await findActiveBlogById(blogId);
  if (blog.ownerId._id.equals(userId)) {
    throw new AppError("No puedes seguir tu propio blog", 400);
  }
  try {
    await Follow.findOneAndUpdate(
      { followerId: userId, blogId: blog._id },
      { $setOnInsert: { followerId: userId, blogId: blog._id } },
      { upsert: true },
    );
  } catch (err) {
    if (err?.code !== 11000) throw err;
  }
  const followersCount = await countActiveFollowers(blog._id);
  return { followersCount, following: true };
}

export async function unfollowBlog(blogId, userId) {
  await Follow.deleteOne({ followerId: userId, blogId });
  const followersCount = await countActiveFollowers(blogId);
  return { followersCount, following: false };
}

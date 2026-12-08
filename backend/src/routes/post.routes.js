import { Router } from "express";
import {
  createPost,
  listMyPosts,
  publishPost,
  listPublicPosts,
  getPublicPost,
  updatePost,
  archivePost,
  getMyPost,
  getMyStats,
} from "../controllers/post.controller.js";
import { authenticate, optionalAuth } from "../middlewares/auth.js";
import { authorize } from "../middlewares/authorize.js";
import { USER_ROLES } from "../models/User.js";
import { listMyBookmarks } from "../controllers/bookmark.controller.js";

const author = [authenticate, authorize(USER_ROLES.AUTHOR)];

export const postRouter = Router();
postRouter.post("/", ...author, createPost);
postRouter.patch("/:id/publish", ...author, publishPost);
postRouter.get("/", optionalAuth, listPublicPosts);
postRouter.get("/:slug", optionalAuth, getPublicPost);
postRouter.put("/:id", ...author, updatePost);
postRouter.delete("/:id", ...author, archivePost);

export const meRouter = Router();
meRouter.get("/stats", ...author, getMyStats);
meRouter.get("/posts", ...author, listMyPosts);
meRouter.get("/posts/:id", ...author, getMyPost);
meRouter.get("/bookmarks", authenticate, listMyBookmarks);

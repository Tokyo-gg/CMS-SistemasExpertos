import { asyncHandler } from "../utils/asyncHandler.js";
import * as blogService from "../services/blog.service.js";

export const createBlog = asyncHandler(async (req, res) => {
  const blog = await blogService.createBlog(req.user._id, req.body ?? {});
  res.status(201).json({
    success: true,
    data: blog,
    message: "Blog creado correctamente",
  });
});

export const listBlogs = asyncHandler(async (req, res) => {
  const data = await blogService.listPublicBlogs(req.query);
  res.status(200).json({ success: true, data });
});

export const getBlog = asyncHandler(async (req, res) => {
  const blog = await blogService.getPublicBlog(req.params.slug);
  res.status(200).json({ success: true, data: blog });
});

export const getBlogRss = asyncHandler(async (req, res) => {
  const origin = process.env.PUBLIC_URL || process.env.CLIENT_URL || `${req.protocol}://${req.get("host")}`;
  const xml = await blogService.getPublicBlogRss(req.params.slug, origin);
  res.set("Content-Type", "application/rss+xml; charset=utf-8");
  res.set("Cache-Control", "public, max-age=300");
  res.status(200).send(xml);
});

export const getMyBlog = asyncHandler(async (req, res) => {
  const blog = await blogService.getMyBlog(req.user._id);
  res.status(200).json({ success: true, data: blog });
});

export const updateBlog = asyncHandler(async (req, res) => {
  const blog = await blogService.updateBlog(req.params.id, req.user._id, req.body ?? {});
  res.status(200).json({
    success: true,
    data: blog,
    message: 'Blog actualizado correctamente',
  });
});
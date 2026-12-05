import { asyncHandler } from '../utils/asyncHandler.js';
import * as adminService from '../services/admin.service.js';

export const getStats = asyncHandler(async (req, res) => {
  const data = await adminService.getStats();
  res.status(200).json({ success: true, data });
});

export const listBlogs = asyncHandler(async (req, res) => {
  const data = await adminService.listBlogs(req.query);
  res.status(200).json({ success: true, data });
});

export const updateBlogStatus = asyncHandler(async (req, res) => {
  const blog = await adminService.setBlogStatus(req.user, req.params.id, req.body?.status);
  res.status(200).json({ success: true, data: { blog }, message: 'Estado del blog actualizado' });
});

export const listComments = asyncHandler(async (req, res) => {
  const data = await adminService.listComments(req.query);
  res.status(200).json({ success: true, data });
});

export const updateCommentStatus = asyncHandler(async (req, res) => {
  const comment = await adminService.setCommentStatus(req.user, req.params.id, req.body?.status);
  res.status(200).json({ success: true, data: { comment }, message: 'Estado del comentario actualizado' });
});

export const listUsers = asyncHandler(async (req, res) => {
  const data = await adminService.listUsers(req.query);
  res.status(200).json({ success: true, data });
});

export const updateUserStatus = asyncHandler(async (req, res) => {
  const user = await adminService.setUserStatus(req.user, req.params.id, req.body?.status);
  res.status(200).json({ success: true, data: { user }, message: 'Estado del usuario actualizado' });
});

export const listPosts = asyncHandler(async (req, res) => {
  const data = await adminService.listAllPosts(req.query);
  res.status(200).json({ success: true, data });
});

export const updatePostStatus = asyncHandler(async (req, res) => {
  const post = await adminService.setPostStatus(req.user, req.params.id, req.body?.status);
  res.status(200).json({ success: true, data: { post }, message: 'Estado de la publicación actualizado' });
});

export const listCategories = asyncHandler(async (req, res) => {
  const categories = await adminService.listAllCategories(req.query);
  res.status(200).json({ success: true, data: { categories } });
});

export const createCategory = asyncHandler(async (req, res) => {
  const category = await adminService.createCategory(req.user, req.body ?? {});
  res.status(201).json({ success: true, data: { category }, message: 'Categoría creada' });
});

export const updateCategory = asyncHandler(async (req, res) => {
  const category = await adminService.updateCategory(req.user, req.params.id, req.body ?? {});
  res.status(200).json({ success: true, data: { category }, message: 'Categoría actualizada' });
});
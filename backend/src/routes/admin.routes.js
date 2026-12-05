import { Router } from 'express';
import {
  listUsers, updateUserStatus, listPosts, updatePostStatus,
  listCategories, createCategory, updateCategory,
  getStats, listBlogs, updateBlogStatus, listComments, updateCommentStatus,
} from '../controllers/admin.controller.js';
import { authenticate } from '../middlewares/auth.js';
import { authorize } from '../middlewares/authorize.js';
import { USER_ROLES } from '../models/User.js';

const router = Router();

router.use(authenticate, authorize(USER_ROLES.ADMIN));

router.get('/stats', getStats);
router.get('/blogs', listBlogs);
router.patch('/blogs/:id/status', updateBlogStatus);
router.get('/comments', listComments);
router.patch('/comments/:id/status', updateCommentStatus);
router.get('/users', listUsers);
router.patch('/users/:id/status', updateUserStatus);
router.get('/posts', listPosts);
router.patch('/posts/:id/status', updatePostStatus);
router.get('/categories', listCategories);
router.post('/categories', createCategory);
router.put('/categories/:id', updateCategory);

export default router;
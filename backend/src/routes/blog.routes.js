import { Router } from 'express';
import { createBlog, listBlogs, getBlog, getBlogRss, updateBlog } from '../controllers/blog.controller.js';
import { getFollowStatus, followBlog, unfollowBlog } from '../controllers/follow.controller.js';
import { authenticate, optionalAuth } from '../middlewares/auth.js';
import { authorize } from '../middlewares/authorize.js';
import { USER_ROLES } from '../models/User.js';

const router = Router();

router.get('/', listBlogs);
router.get('/:slug/rss.xml', getBlogRss);
router.get('/:id/follow', optionalAuth, getFollowStatus);
router.put('/:id/follow', authenticate, followBlog);
router.delete('/:id/follow', authenticate, unfollowBlog);
router.get('/:slug', getBlog);
router.post('/', authenticate, authorize(USER_ROLES.AUTHOR), createBlog);
router.put('/:id', authenticate, authorize(USER_ROLES.AUTHOR), updateBlog);

export default router;

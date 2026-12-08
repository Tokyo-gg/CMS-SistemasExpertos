import { Router } from 'express';
import { listComments, createComment, updateComment, hideComment } from '../controllers/comment.controller.js';
import { getReactions, addReaction, toggleReaction, removeReaction } from '../controllers/reaction.controller.js';
import { getBookmarkStatus, addBookmark, removeBookmark } from '../controllers/bookmark.controller.js';
import { authenticate, optionalAuth } from '../middlewares/auth.js';

const router = Router();

router.get('/posts/:id/comments', listComments);
router.post('/posts/:id/comments', authenticate, createComment);
router.put('/comments/:id', authenticate, updateComment);
router.delete('/comments/:id', authenticate, hideComment);

router.get('/posts/:id/reactions', optionalAuth, getReactions);
router.post('/posts/:id/reactions', authenticate, toggleReaction);
router.put('/posts/:id/reactions', authenticate, addReaction);
router.delete('/posts/:id/reactions/:type', authenticate, removeReaction);

router.get('/posts/:id/bookmark', optionalAuth, getBookmarkStatus);
router.put('/posts/:id/bookmark', authenticate, addBookmark);
router.delete('/posts/:id/bookmark', authenticate, removeBookmark);

export default router;
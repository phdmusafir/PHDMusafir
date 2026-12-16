const express = require('express');
const router = express.Router();
const { toggleBookmark, toggleBlogBookmark, getBookmarks } = require('../controllers/userController');
const { protect } = require('../middlewares/authMiddleware');

// POST /api/users/bookmark/blog/:id  → save / unsave a journal post
router.post('/bookmark/blog/:id', protect, toggleBlogBookmark);

// POST /api/users/bookmark/:id       → save / unsave a story
router.post('/bookmark/:id', protect, toggleBookmark);

// GET /api/users/bookmarks
router.get('/bookmarks', protect, getBookmarks);

module.exports = router;

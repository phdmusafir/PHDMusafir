const mongoose = require('mongoose');
const User = require('../models/User');
const Story = require('../models/Story');
const Blog = require('../models/Blog');

// The bookmark list on the user for each kind of post
const FIELD = { story: 'bookmarks', blog: 'blogBookmarks' };

/**
 * Save or unsave a post. Only published posts can be saved: a story that
 * exists, or a journal post that has been accepted.
 */
const toggle = (kind) => async (req, res) => {
  try {
    const { id } = req.params;
    const exists = mongoose.isValidObjectId(id) && (kind === 'story'
      ? await Story.exists({ _id: id })
      : await Blog.exists({ _id: id, status: 'accepted' }));

    const field = FIELD[kind];
    const user = await User.findById(req.user._id);
    const isBookmarked = user[field].some((b) => String(b) === String(id));

    // Unsaving always works (the post may have been unpublished since)
    if (!isBookmarked && !exists) {
      return res.status(404).json({ success: false, message: 'Post not found' });
    }

    await User.updateOne(
      { _id: user._id },
      isBookmarked ? { $pull: { [field]: id } } : { $addToSet: { [field]: id } }
    );
    const updated = await User.findById(user._id).select('bookmarks blogBookmarks');

    res.status(200).json({
      success: true,
      saved: !isBookmarked,
      message: isBookmarked ? 'Bookmark removed' : 'Bookmark added',
      bookmarks: updated.bookmarks,
      blogBookmarks: updated.blogBookmarks,
    });
  } catch (error) {
    console.error('Error toggling bookmark:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// POST /api/users/bookmark/:id        (story)
exports.toggleBookmark = toggle('story');
// POST /api/users/bookmark/blog/:id   (journal post)
exports.toggleBlogBookmark = toggle('blog');

// GET /api/users/bookmarks → saved stories and saved (still published) posts
exports.getBookmarks = async (req, res) => {
  try {
    const user = await User.findById(req.user._id)
      .populate('bookmarks')
      .populate({
        path: 'blogBookmarks',
        match: { status: 'accepted' },
        select: '-adminNote',
        populate: { path: 'author', select: 'name profilePicture' },
      });
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    res.status(200).json({
      success: true,
      bookmarks: user.bookmarks.filter(Boolean),
      blogBookmarks: user.blogBookmarks.filter(Boolean),
    });
  } catch (error) {
    console.error('Error fetching bookmarks:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

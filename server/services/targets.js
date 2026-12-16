const mongoose = require('mongoose');
const Story = require('../models/Story');
const Blog = require('../models/Blog');

/**
 * Find a post that the public may see, or null.
 * Stories are published as soon as the admin uploads them; a journal post
 * (Blog) is public only once accepted. Pending, rejected and deleted posts,
 * and ids that don't exist, all count as "not found".
 */
const findPublicTarget = async (targetModel, id) => {
  if (!mongoose.isValidObjectId(id)) return null;
  if (targetModel === 'Story') return Story.findById(id).select('_id');
  if (targetModel === 'Blog') return Blog.findOne({ _id: id, status: 'accepted' }).select('_id');
  return null;
};

/** Find a public post by id when the caller doesn't say which kind it is. */
const findAnyPublicTarget = async (id) =>
  (await findPublicTarget('Story', id) && 'Story') ||
  (await findPublicTarget('Blog', id) && 'Blog') ||
  null;

module.exports = { findPublicTarget, findAnyPublicTarget };

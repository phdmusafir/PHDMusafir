const mongoose = require('mongoose');
const { CATEGORIES } = require('../config/categories');

const storySchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Title is required'],
      trim: true,
      maxlength: [150, 'Title cannot exceed 150 characters'],
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
      trim: true,
    },
    image: {
      type: String, // Public URL, /media/<key>
      required: [true, 'Image is required'],
    },
    imagePublicId: {
      type: String, // Storage key, for deletion/updates
    },
    placeVisited: {
      type: String,
      required: [true, 'Place visited is required'],
      trim: true,
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      trim: true,
      enum: {
        values: CATEGORIES,
        message: `Category must be one of: ${CATEGORIES.join(', ')}`,
      },
    },
    tags: {
      type: [String],
      default: [],
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: false, // false for now so old stories without user still work
    },
  },
  {
    timestamps: true,
  }
);

// Index for efficient grouping queries (by city → by category)
storySchema.index({ placeVisited: 1, category: 1 });
storySchema.index({ user: 1 });

module.exports = mongoose.model('Story', storySchema);

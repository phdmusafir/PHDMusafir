/**
 * Image uploads: multer reads the file into memory, sharp shrinks it and
 * converts it to WebP, and services/storage saves it.
 *
 * After this middleware each uploaded file carries the same two fields the
 * controllers used with Cloudinary, so they did not need to change shape:
 *   file.path      → public URL, e.g. /media/stories/1712345678-ab12cd.webp
 *   file.filename  → storage key,    stories/1712345678-ab12cd.webp
 *
 * Usage is unchanged too: `upload.single('image')`, `uploadBlog.array('images', 1)`.
 * Each returns a pair of middlewares, which Express accepts wherever one is expected.
 */
const crypto = require('crypto');
const multer = require('multer');
const sharp = require('sharp');
const storage = require('../services/storage');

// One vCPU on the VPS: process one image at a time and keep no decoded-image cache.
sharp.concurrency(1);
sharp.cache(false);

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB per file, before compression
const WEBP_QUALITY = 80;
const INVALID_IMAGE_MSG = 'Only JPG, PNG, and WebP images are allowed';

// Only allow image MIME types (the browser's claim; sharp checks the bytes below)
const fileFilter = (req, file, cb) => {
  const allowedMimeTypes = ['image/jpeg', 'image/png', 'image/webp'];
  if (allowedMimeTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error(INVALID_IMAGE_MSG), false);
  }
};

const newKey = (folder) =>
  `${folder}/${Date.now()}-${crypto.randomBytes(6).toString('hex')}.webp`;

/**
 * @param folder  sub-folder under the upload directory (stories, blogs, covers)
 * @param width   longest allowed width; larger images are scaled down to fit
 * @param height  longest allowed height; aspect ratio is always kept
 */
const makeUploader = ({ folder, width, height }) => {
  const parse = multer({
    storage: multer.memoryStorage(),
    fileFilter,
    limits: { fileSize: MAX_FILE_SIZE },
  });

  const processAndStore = async (req, res, next) => {
    const files = req.file ? [req.file] : (Array.isArray(req.files) ? req.files : []);
    const saved = [];
    try {
      for (const file of files) {
        // e.g. an online-only OneDrive photo; server.js turns this into a helpful message
        if (!file.buffer || file.size === 0) throw new Error('Empty file');

        let output;
        try {
          output = await sharp(file.buffer)
            .rotate() // apply the phone's EXIF orientation, then drop the metadata
            .resize({ width, height, fit: 'inside', withoutEnlargement: true })
            .webp({ quality: WEBP_QUALITY })
            .toBuffer();
        } catch {
          // Not actually an image, or a corrupt one, whatever its MIME type said
          throw new Error(INVALID_IMAGE_MSG);
        }

        const { key, url } = await storage.save(newKey(folder), output);
        saved.push(key);
        file.path = url;
        file.filename = key;
        file.size = output.length;
        file.mimetype = 'image/webp';
        delete file.buffer; // free the original's memory now
      }

      // The image is saved before the controller validates the rest of the
      // form. If the request then fails (missing title, bad category, a
      // database error …), nothing references the image: delete it, so
      // rejected submissions don't leave orphaned files on the disk.
      if (saved.length) {
        res.on('finish', () => {
          if (res.statusCode >= 400) {
            Promise.all(saved.map((key) => storage.remove(key).catch(() => {})));
          }
        });
      }
      next();
    } catch (err) {
      // Don't leave half of a multi-file upload behind
      await Promise.all(saved.map((key) => storage.remove(key).catch(() => {})));
      next(err);
    }
  };

  return {
    single: (field) => [parse.single(field), processAndStore],
    array: (field, maxCount) => [parse.array(field, maxCount), processAndStore],
  };
};

// Stories (cover photo and inline photos in the text)
const upload = makeUploader({ folder: 'stories', width: 1600, height: 1600 });
// Journal posts
const uploadBlog = makeUploader({ folder: 'blogs', width: 1920, height: 1920 });
// Admin-managed category covers and site images (large hero banners)
const uploadCover = makeUploader({ folder: 'covers', width: 2400, height: 2400 });

module.exports = upload;
module.exports.uploadBlog = uploadBlog;
module.exports.uploadCover = uploadCover;

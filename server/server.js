require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const ensureAdmin = require('./config/ensureAdmin');
const storage = require('./services/storage');

// Refuse to start without the secrets the app cannot work without
for (const name of ['MONGODB_URI', 'JWT_SECRET']) {
  if (!process.env[name]) {
    console.error(`${name} is not set. Add it to server/.env (see .env.example).`);
    process.exit(1);
  }
}

const app = express();
const PORT = process.env.PORT || 5000;

// One reverse proxy (Caddy) sits in front in production; trust exactly that hop
// so req.ip is the visitor's address, not the proxy's.
app.set('trust proxy', 1);
// Don't advertise the framework in every response
app.disable('x-powered-by');

// Connect to MongoDB, then create the first admin from ADMIN_EMAIL / ADMIN_PASSWORD
connectDB().then(async () => {
  try {
    console.log(`Admin: ${await ensureAdmin()}`);
  } catch (err) {
    console.error('Admin setup failed:', err.message);
  }
});

// CORS: in production the site and the API share one domain, so browsers need
// no CORS at all, and other websites get no CORS headers (their scripts can't
// read API responses). CORS_ORIGINS (comma-separated) lists any other origins
// that may call the API. In development, with it empty, every origin is allowed.
const corsOrigins = (process.env.CORS_ORIGINS || '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);
if (corsOrigins.length) {
  app.use(cors({ origin: corsOrigins }));
} else if (process.env.NODE_ENV !== 'production') {
  app.use(cors());
}
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Uploaded images. In production nginx in the web container serves /media
// straight from disk and requests never reach here; this serves them in local
// development (through Vite's proxy) and as a fallback.
app.use('/media', express.static(storage.UPLOAD_DIR, { maxAge: '30d', immutable: true, index: false }));

// In production, a server error never sends its internal details (file paths,
// database messages) to the browser: the `error` field is dropped from every
// 5xx response, and the real error stays in the server log. Many handlers
// build `{ message, error: err.message }` themselves, so this is done once, here.
if (process.env.NODE_ENV === 'production') {
  app.use((req, res, next) => {
    const json = res.json.bind(res);
    res.json = (body) => {
      if (res.statusCode >= 500 && body && typeof body === 'object' && 'error' in body) {
        const { error, ...rest } = body; // eslint-disable-line no-unused-vars
        return json(rest);
      }
      return json(body);
    };
    next();
  });
}

// Say loudly at startup if images cannot be saved
storage.checkWritable().then((problem) => {
  if (problem) console.error(`UPLOADS NOT WRITABLE (${problem}): every image upload will fail. Fix the folder's owner.`);
});

// Health check route: 503 until the database is connected and the upload
// folder is writable, so Docker and the deploy job only call the API healthy
// when it can actually serve requests, uploads included.
app.get('/api/health', async (req, res) => {
  const dbReady = mongoose.connection.readyState === 1;
  const uploadsProblem = await storage.checkWritable();
  const ok = dbReady && !uploadsProblem;
  res.status(ok ? 200 : 503).json({
    status: ok ? 'ok' : 'unhealthy',
    database: dbReady ? 'connected' : 'not connected',
    uploads: uploadsProblem ? 'not writable' : 'writable',
    message: 'The Traveler\'s Vellum API is running',
  });
});

// Routes
const authRoutes = require('./routes/authRoutes');
const storyRoutes = require('./routes/storyRoutes');
const userRoutes = require('./routes/userRoutes');
const journalRoutes = require('./routes/journalRoutes');
const blogRoutes = require('./routes/blogRoutes');
const adminRoutes = require('./routes/adminRoutes');
const commentRoutes = require('./routes/commentRoutes');
const coverRoutes = require('./routes/coverRoutes');
const siteImageRoutes = require('./routes/siteImageRoutes');
const siteRoutes = require('./routes/siteRoutes');
app.use('/api/auth', authRoutes);
app.use('/api/stories', storyRoutes);
app.use('/api/users', userRoutes);
app.use('/api/journals', journalRoutes);
app.use('/api/blogs', blogRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/comments', commentRoutes);
app.use('/api/covers', coverRoutes);
app.use('/api/site-images', siteImageRoutes);
app.use('/api/site', siteRoutes);

// 404 handler
app.use((req, res) => {
  res.status(404).json({ message: 'Route not found' });
});

// Global error handler
app.use((err, req, res, next) => {
  const detail = err?.message || err?.error?.message || (typeof err === 'string' ? err : 'Unknown error');
  console.error(`[${req.method} ${req.originalUrl}] error:`, err?.stack || err);

  // File too large / too many files, etc.
  if (err?.name === 'MulterError') {
    return res.status(400).json({ message: detail, error: detail });
  }
  // Rejected file type from our upload fileFilter
  if (/Only JPG, PNG, and WebP/.test(detail)) {
    return res.status(400).json({ message: detail, error: detail });
  }
  // The browser sent a 0-byte image (e.g. an online-only OneDrive photo)
  if (detail === 'Empty file') {
    const msg = 'The selected image is empty (0 bytes). If it is stored in OneDrive or another cloud folder, open it once so it downloads, then select it again.';
    return res.status(400).json({ message: msg, error: detail });
  }
  // Saving the image failed on the server (e.g. the disk is full)
  if (err?.code === 'ENOSPC') {
    return res.status(507).json({ message: 'Image upload failed: the server is out of storage space', error: detail });
  }

  res.status(500).json({ message: 'Internal server error', error: detail });
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

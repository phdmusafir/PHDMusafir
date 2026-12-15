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

// Connect to MongoDB, then create the first admin from ADMIN_EMAIL / ADMIN_PASSWORD
connectDB().then(async () => {
  try {
    console.log(`Admin: ${await ensureAdmin()}`);
  } catch (err) {
    console.error('Admin setup failed:', err.message);
  }
});

// CORS: in production the site and the API share one domain, so browsers need
// no CORS at all. CORS_ORIGINS (comma-separated) lists any other origins that
// may call the API; left empty in development, every origin is allowed.
const corsOrigins = (process.env.CORS_ORIGINS || '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);
app.use(cors(corsOrigins.length ? { origin: corsOrigins } : {}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Uploaded images. In production nginx in the web container serves /media
// straight from disk and requests never reach here; this serves them in local
// development (through Vite's proxy) and as a fallback.
app.use('/media', express.static(storage.UPLOAD_DIR, { maxAge: '30d', immutable: true, index: false }));

// Health check route: 503 until the database is connected, so Docker and the
// deploy job only call the API healthy when it can actually serve requests.
app.get('/api/health', (req, res) => {
  const dbReady = mongoose.connection.readyState === 1;
  res.status(dbReady ? 200 : 503).json({
    status: dbReady ? 'ok' : 'starting',
    database: dbReady ? 'connected' : 'not connected',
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
app.use('/api/auth', authRoutes);
app.use('/api/stories', storyRoutes);
app.use('/api/users', userRoutes);
app.use('/api/journals', journalRoutes);
app.use('/api/blogs', blogRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/comments', commentRoutes);
app.use('/api/covers', coverRoutes);
app.use('/api/site-images', siteImageRoutes);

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

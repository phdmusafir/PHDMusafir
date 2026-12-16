const express = require('express');
const router = express.Router();
const { getSiteStats, search, sitemap } = require('../controllers/siteController');

// GET /api/site/stats   → homepage totals
router.get('/stats', getSiteStats);

// GET /api/site/search  → ?q=text&category=Name
router.get('/search', search);

// GET /api/site/sitemap.xml → served at /sitemap.xml by nginx
router.get('/sitemap.xml', sitemap);

module.exports = router;

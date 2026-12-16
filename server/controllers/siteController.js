const Story = require('../models/Story');
const Blog = require('../models/Blog');

const PUBLIC_BLOG = { status: 'accepted' };
const cityKey = (c = '') => c.trim().toLowerCase();

/**
 * @desc    Real totals for the homepage: published stories and posts,
 *          distinct destinations and categories
 * @route   GET /api/site/stats
 * @access  Public
 */
const getSiteStats = async (req, res) => {
  try {
    const [stories, posts, storyCities, blogCities, storyCats, blogCats] = await Promise.all([
      Story.countDocuments(),
      Blog.countDocuments(PUBLIC_BLOG),
      Story.distinct('placeVisited'),
      Blog.distinct('city', PUBLIC_BLOG),
      Story.distinct('category'),
      Blog.distinct('category', PUBLIC_BLOG),
    ]);
    const destinations = new Set([...storyCities, ...blogCities].map(cityKey).filter(Boolean)).size;
    const categories = new Set([...storyCats, ...blogCats].filter(Boolean)).size;
    res.status(200).json({ success: true, data: { stories, posts, destinations, categories } });
  } catch (error) {
    console.error('getSiteStats error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * @desc    Search published stories and posts by title, place, category or tag
 * @route   GET /api/site/search?q=&category=
 * @access  Public
 */
const search = async (req, res) => {
  try {
    const q = String(req.query.q || '').trim().slice(0, 80);
    const category = String(req.query.category || '').trim().slice(0, 40);
    if (!q && !category) {
      return res.status(200).json({ success: true, data: { stories: [], posts: [] } });
    }

    const re = q ? new RegExp(escapeRegex(q), 'i') : null;
    const storyFilter = {};
    const blogFilter = { ...PUBLIC_BLOG };
    if (re) {
      storyFilter.$or = [{ title: re }, { placeVisited: re }, { category: re }, { tags: re }];
      blogFilter.$or = [{ title: re }, { city: re }, { category: re }];
    }
    if (category) {
      storyFilter.category = category;
      blogFilter.category = category;
    }

    const [stories, posts] = await Promise.all([
      Story.find(storyFilter).sort({ createdAt: -1 }).limit(30)
        .select('title placeVisited category image createdAt'),
      Blog.find(blogFilter).sort({ createdAt: -1 }).limit(30)
        .select('title city category images createdAt')
        .populate('author', 'name'),
    ]);
    res.status(200).json({ success: true, data: { stories, posts } });
  } catch (error) {
    console.error('search error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

const xmlEscape = (s) => String(s).replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }[c]));

/**
 * @desc    sitemap.xml for search engines: the main pages, every published
 *          post, story and journal city. nginx serves it at /sitemap.xml.
 * @route   GET /api/site/sitemap.xml
 * @access  Public
 */
const sitemap = async (req, res) => {
  try {
    const base = (process.env.SITE_URL || 'https://phdmusafir.com').replace(/\/$/, '');
    const [stories, posts] = await Promise.all([
      Story.find().select('_id updatedAt').lean(),
      Blog.find(PUBLIC_BLOG).select('_id city updatedAt').lean(),
    ]);
    const day = (d) => (d ? new Date(d).toISOString().slice(0, 10) : undefined);
    const urls = [
      { loc: '/' }, { loc: '/discover' }, { loc: '/journal' },
      ...[...new Set(posts.map((p) => cityKey(p.city).replace(/\s+/g, '-')).filter(Boolean))]
        .map((slug) => ({ loc: `/journal/city/${encodeURIComponent(slug)}` })),
      ...posts.map((p) => ({ loc: `/journal/${p._id}`, lastmod: day(p.updatedAt) })),
      ...stories.map((s) => ({ loc: `/discover?story=${s._id}`, lastmod: day(s.updatedAt) })),
    ];
    const body = urls.map(({ loc, lastmod }) =>
      `  <url><loc>${xmlEscape(base + loc)}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ''}</url>`
    ).join('\n');
    res.type('application/xml').set('Cache-Control', 'public, max-age=3600').send(
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`
    );
  } catch (error) {
    console.error('sitemap error:', error);
    res.status(500).type('text/plain').send('Sitemap unavailable');
  }
};

module.exports = { getSiteStats, search, sitemap };

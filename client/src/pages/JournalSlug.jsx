import { useEffect, useState } from 'react';
import { useParams, Navigate } from 'react-router-dom';
import BlogDetail from './BlogDetail';
import NotFound from './NotFound';
import api from '../services/api';

const isObjectId = (s = '') => /^[0-9a-fA-F]{24}$/.test(String(s));
const toSlug = (s = '') => s.trim().toLowerCase().replace(/\s+/g, '-');

/**
 * /journal/:slug — router for two cases:
 *   1. MongoDB ObjectId  → render BlogDetail directly
 *   2. City slug         → redirect to /journal/city/:slug, but only for a city
 *                          that has posts; anything else is a 404
 */
export default function JournalSlug() {
  const { slug } = useParams();
  const [cityExists, setCityExists] = useState(null); // null = checking

  useEffect(() => {
    if (isObjectId(slug)) return;
    let alive = true;
    setCityExists(null);
    api.get('/blogs')
      .then((res) => {
        const cities = (res.data.data || []).map((b) => toSlug(b.city || ''));
        if (alive) setCityExists(cities.includes(toSlug(slug)));
      })
      .catch(() => { if (alive) setCityExists(false); });
    return () => { alive = false; };
  }, [slug]);

  if (isObjectId(slug)) return <BlogDetail />;
  if (cityExists === null) return <div style={{ minHeight: '100vh' }} />;
  if (!cityExists) return <NotFound />;

  // Legacy /journal/<city-slug> → /journal/city/<city-slug>
  return <Navigate to={`/journal/city/${toSlug(slug)}`} replace />;
}

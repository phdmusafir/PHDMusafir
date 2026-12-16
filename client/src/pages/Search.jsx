import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { FiSearch, FiMapPin, FiX } from 'react-icons/fi';
import api from '../services/api';
import { CATEGORIES } from '../config/categories';

/**
 * /search?q=<text>&category=<name>
 * Searches published stories and journal posts by title, place, category
 * and (stories) tags.
 */
export default function Search() {
  const [params, setParams] = useSearchParams();
  const q = params.get('q') || '';
  const category = params.get('category') || '';
  const [text, setText] = useState(q);
  const [results, setResults] = useState({ stories: [], posts: [] });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => { setText(q); }, [q]);

  useEffect(() => {
    if (!q && !category) { setResults({ stories: [], posts: [] }); return; }
    let alive = true;
    setLoading(true); setError('');
    api.get('/site/search', { params: { q, category } })
      .then((res) => { if (alive) setResults(res.data.data); })
      .catch(() => { if (alive) setError('Search failed. Please try again.'); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [q, category]);

  const update = (next) => {
    const p = new URLSearchParams();
    const nq = next.q ?? q;
    const nc = next.category ?? category;
    if (nq.trim()) p.set('q', nq.trim());
    if (nc) p.set('category', nc);
    setParams(p);
  };

  const total = results.stories.length + results.posts.length;
  const searched = Boolean(q || category);

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg, #F8F5F1)', paddingTop: 80 }}>
      <div style={{ maxWidth: 860, margin: '0 auto', padding: 'clamp(2rem, 6vw, 3.5rem) clamp(1.25rem, 5vw, 2rem) 5rem' }}>
        <h1 style={{ fontFamily: 'var(--font-serif)', fontSize: 'clamp(1.8rem, 5vw, 2.6rem)', fontWeight: 700, color: '#1A1A1A', margin: '0 0 1.25rem' }}>
          Search
        </h1>

        <form
          role="search"
          onSubmit={(e) => { e.preventDefault(); update({ q: text }); }}
          style={{ display: 'flex', gap: '0.5rem' }}
        >
          <label htmlFor="pm-search" className="sr-only">Search stories and posts</label>
          <div style={{ flex: 1, position: 'relative' }}>
            <FiSearch style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: '#9A9A9A' }} />
            <input
              id="pm-search"
              type="search"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="A city, a place, a story title…"
              autoFocus
              maxLength={80}
              style={{
                width: '100%', boxSizing: 'border-box',
                padding: '0.85rem 1rem 0.85rem 2.5rem',
                borderRadius: 12, border: '1px solid #E4DFD8', background: '#fff',
                fontSize: '1rem', fontFamily: 'var(--font-sans)', outline: 'none',
              }}
            />
          </div>
          <button type="submit" style={{
            padding: '0 1.3rem', borderRadius: 12, border: 'none', cursor: 'pointer',
            background: 'linear-gradient(135deg,#3B5F54,#2A483E)', color: '#fff',
            fontWeight: 600, fontFamily: 'var(--font-sans)',
          }}>
            Search
          </button>
        </form>

        {/* Category filter */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', marginTop: '1rem' }}>
          {CATEGORIES.map((c) => {
            const active = c === category;
            return (
              <button
                key={c}
                type="button"
                aria-pressed={active}
                onClick={() => update({ category: active ? '' : c })}
                style={{
                  display: 'inline-flex', alignItems: 'center', gap: '0.3rem',
                  padding: '0.35rem 0.8rem', borderRadius: 999, cursor: 'pointer',
                  fontSize: '0.78rem', fontWeight: 600, fontFamily: 'var(--font-sans)',
                  border: `1px solid ${active ? '#3B5F54' : '#E4DFD8'}`,
                  background: active ? '#3B5F54' : '#fff',
                  color: active ? '#fff' : '#4A4A4A',
                }}
              >
                {c}{active && <FiX />}
              </button>
            );
          })}
        </div>

        <div style={{ marginTop: '2rem' }} aria-live="polite">
          {loading && <p style={{ color: '#9A9A9A' }}>Searching…</p>}
          {error && <p style={{ color: '#B91C1C' }}>{error}</p>}
          {!loading && !error && searched && total === 0 && (
            <p style={{ color: '#6B6B6B' }}>
              Nothing found{q ? <> for “{q}”</> : null}{category ? <> in {category}</> : null}.
              {' '}Try another word, or <Link to="/discover" style={{ color: '#3B5F54', fontWeight: 600 }}>browse all stories</Link>.
            </p>
          )}
          {!searched && (
            <p style={{ color: '#9A9A9A' }}>Type a place or a title, or pick a category.</p>
          )}

          {!loading && results.stories.length > 0 && (
            <ResultGroup title="Stories">
              {results.stories.map((s) => (
                <ResultRow
                  key={s._id}
                  to={`/discover?story=${s._id}`}
                  image={s.image}
                  title={s.title}
                  meta={`${s.placeVisited} · ${s.category}`}
                />
              ))}
            </ResultGroup>
          )}
          {!loading && results.posts.length > 0 && (
            <ResultGroup title="Journal posts">
              {results.posts.map((p) => (
                <ResultRow
                  key={p._id}
                  to={`/journal/${p._id}`}
                  image={p.images?.[0]?.url}
                  title={p.title}
                  meta={`${p.city} · ${p.category}${p.author?.name ? ` · by ${p.author.name}` : ''}`}
                />
              ))}
            </ResultGroup>
          )}
        </div>
      </div>
    </div>
  );
}

function ResultGroup({ title, children }) {
  return (
    <section style={{ marginBottom: '2rem' }}>
      <h2 style={{ fontSize: '0.7rem', fontWeight: 700, letterSpacing: '0.2em', textTransform: 'uppercase', color: '#9A9A9A', margin: '0 0 0.75rem' }}>
        {title}
      </h2>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>{children}</div>
    </section>
  );
}

function ResultRow({ to, image, title, meta }) {
  return (
    <Link to={to} style={{
      display: 'flex', gap: '0.9rem', alignItems: 'center', overflow: 'hidden',
      background: '#fff', borderRadius: 12, border: '1px solid #F0EDE8',
      textDecoration: 'none', color: 'inherit', minHeight: 72,
    }}>
      {image && <img src={image} alt="" style={{ width: 88, height: 72, objectFit: 'cover', flexShrink: 0 }} />}
      <div style={{ padding: '0.6rem 0.9rem 0.6rem 0', minWidth: 0, paddingLeft: image ? 0 : '0.9rem' }}>
        <p style={{ fontFamily: 'var(--font-serif)', fontWeight: 700, color: '#1A1A1A', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {title}
        </p>
        <p style={{ fontSize: '0.78rem', color: '#9A9A9A', margin: '0.2rem 0 0', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
          <FiMapPin style={{ flexShrink: 0 }} /> {meta}
        </p>
      </div>
    </Link>
  );
}

import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { FiCompass, FiHome } from 'react-icons/fi';

/** Shown for any address the site doesn't have. */
export default function NotFound({ title = 'Page not found', message }) {
  useEffect(() => {
    const prev = document.title;
    document.title = `${title} · PHDMusafir`;
    return () => { document.title = prev; };
  }, [title]);

  return (
    <div style={{
      minHeight: '100vh', paddingTop: 80, background: 'var(--bg, #F8F5F1)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      textAlign: 'center', padding: '8rem 1.5rem 4rem',
    }}>
      <div style={{ maxWidth: 480 }}>
        <p style={{
          fontFamily: 'var(--font-serif)', fontSize: 'clamp(4rem, 14vw, 7rem)',
          fontWeight: 700, color: 'rgba(59,95,84,0.18)', lineHeight: 1, margin: 0,
        }}>
          404
        </p>
        <h1 style={{
          fontFamily: 'var(--font-serif)', fontSize: 'clamp(1.6rem, 4vw, 2.2rem)',
          fontWeight: 700, color: '#1A1A1A', margin: '0.5rem 0 0.75rem',
        }}>
          {title}
        </h1>
        <p style={{ color: '#6B6B6B', lineHeight: 1.65, margin: '0 0 2rem' }}>
          {message || 'This page may have moved, or the link may be mistyped.'}
        </p>
        <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
          <Link to="/" style={{
            display: 'inline-flex', alignItems: 'center', gap: '0.45rem',
            padding: '0.75rem 1.4rem', borderRadius: 12, textDecoration: 'none',
            background: 'linear-gradient(135deg,#3B5F54,#2A483E)', color: '#fff', fontWeight: 600,
          }}>
            <FiHome /> Go home
          </Link>
          <Link to="/discover" style={{
            display: 'inline-flex', alignItems: 'center', gap: '0.45rem',
            padding: '0.75rem 1.4rem', borderRadius: 12, textDecoration: 'none',
            border: '1px solid rgba(59,95,84,0.3)', color: '#3B5F54', fontWeight: 600,
          }}>
            <FiCompass /> Discover stories
          </Link>
        </div>
      </div>
    </div>
  );
}

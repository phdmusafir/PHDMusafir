import { Link, useLocation, useNavigate } from 'react-router-dom';
import { FiUploadCloud, FiCompass, FiHome, FiLogIn, FiLogOut, FiBook, FiShield, FiPenTool, FiSearch, FiImage, FiMenu, FiX, FiUser } from 'react-icons/fi';
import { FaFacebookF, FaPinterestP, FaInstagram, FaYoutube, FaLinkedinIn, FaGithub } from 'react-icons/fa';
import { SOCIAL_LINKS } from '../config/social';

const SOCIAL_ICONS = [
  ['instagram', FaInstagram, 'Instagram'],
  ['youtube', FaYoutube, 'YouTube'],
  ['facebook', FaFacebookF, 'Facebook'],
  ['pinterest', FaPinterestP, 'Pinterest'],
  ['linkedin', FaLinkedinIn, 'LinkedIn'],
  ['github', FaGithub, 'GitHub'],
].filter(([key]) => SOCIAL_LINKS[key]);
import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useSiteImages } from '../context/SiteImagesContext';

export default function Navbar() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { user, isLoggedIn, logoutUser } = useAuth();
  const { editMode, setEditMode } = useSiteImages();
  const isHero = pathname === '/' || pathname === '/discover';
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  /* Close the menu on navigation and on Escape */
  useEffect(() => { setMenuOpen(false); }, [pathname]);
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e) => { if (e.key === 'Escape') setMenuOpen(false); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [menuOpen]);

  /* Track scroll position */
  useEffect(() => {
    if (!isHero) return;
    const handle = () => setScrolled(window.scrollY > 40);
    window.addEventListener('scroll', handle, { passive: true });
    handle();
    return () => window.removeEventListener('scroll', handle);
  }, [isHero]);

  const frosted = scrolled || !isHero || menuOpen;

  const isAuthPage = pathname === '/login' || pathname === '/register';
  if (isAuthPage) return null;

  const navLink = (to, label, Icon, matchPrefix = false) => {
    const isActive = matchPrefix ? pathname.startsWith(to) : pathname === to;
    return (
      <Link
        key={to}
        to={to}
        className="pm-nav-link"
        aria-current={isActive ? 'page' : undefined}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '0.4rem',
          padding: '0.45rem 0.9rem',
          borderRadius: '10px',
          fontSize: '0.86rem',
          fontFamily: 'var(--font-sans)',
          fontWeight: 600,
          textDecoration: 'none',
          whiteSpace: 'nowrap',
          transition: 'all 0.22s ease',
          letterSpacing: '0.01em',
          color: isActive ? '#fff' : 'rgba(255,255,255,0.75)',
          background: isActive ? 'rgba(255,255,255,0.12)' : 'transparent',
          borderBottom: isActive ? '1px solid rgba(255,255,255,0.45)' : '1px solid transparent',
        }}
        onMouseEnter={(e) => { if (!isActive) e.currentTarget.style.color = '#fff'; }}
        onMouseLeave={(e) => { if (!isActive) e.currentTarget.style.color = 'rgba(255,255,255,0.75)'; }}
      >
        <Icon style={{ fontSize: '0.95rem', flexShrink: 0 }} />
        {label}
      </Link>
    );
  };

  const handleLogout = () => { logoutUser(); navigate('/'); };

  const isAdmin = user?.role === 'admin';
  const links = [
    navLink('/', 'Home', FiHome),
    navLink('/discover', 'Discover', FiCompass),
    navLink('/journal', 'Journal', FiBook, true),
    // Write a Post — logged-in non-admin users; the admin shares stories instead
    isLoggedIn && !isAdmin && navLink('/write-blog', 'Write a Post', FiPenTool, true),
    isAdmin && navLink('/upload', 'Share Story', FiUploadCloud),
    isAdmin && navLink('/admin', 'Admin', FiShield),
  ].filter(Boolean);

  // Admin — show/hide the in-place "Change image" buttons
  const editImagesBtn = isAdmin && (
    <button
      type="button"
      onClick={() => setEditMode(!editMode)}
      title={editMode ? 'Hide the "Change image" buttons' : 'Show "Change image" buttons on every image'}
      aria-pressed={editMode}
      className="pm-nav-edit"
      style={{
        display: 'inline-flex', alignItems: 'center', gap: '0.4rem',
        padding: '0.4rem 0.8rem',
        borderRadius: 999, cursor: 'pointer', whiteSpace: 'nowrap',
        fontFamily: 'var(--font-sans)', fontSize: '0.78rem', fontWeight: 600,
        color: '#fff',
        background: editMode ? 'rgba(192,122,79,0.85)' : 'rgba(255,255,255,0.10)',
        border: `1px solid ${editMode ? 'rgba(255,255,255,0.35)' : 'rgba(255,255,255,0.22)'}`,
        transition: 'background 0.2s ease',
      }}
    >
      <FiImage style={{ fontSize: '0.9rem' }} />
      Edit images: {editMode ? 'On' : 'Off'}
    </button>
  );

  const searchBtn = (
    <Link
      to="/search"
      className="pm-nav-social__icon"
      aria-label="Search stories and posts"
      title="Search"
    >
      <FiSearch />
    </Link>
  );

  const socialIcons = SOCIAL_ICONS.map(([key, Icon, label]) => (
    <a key={key} className="pm-nav-social__icon" href={SOCIAL_LINKS[key]} target="_blank" rel="noreferrer" aria-label={label}>
      <Icon />
    </a>
  ));

  const avatar = (
    <div style={{
      width: 30, height: 30, borderRadius: '50%',
      background: 'rgba(0,0,0,0.3)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontSize: '0.75rem', fontWeight: 700, color: '#fff',
      flexShrink: 0, overflow: 'hidden',
      border: '1px solid rgba(255,255,255,0.2)',
    }}>
      {user?.profilePicture ? (
        <img src={user.profilePicture} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
      ) : (
        user?.name?.charAt(0)?.toUpperCase() || '?'
      )}
    </div>
  );

  return (
    <nav className="pm-nav" style={{
      position: 'fixed', top: 0, left: 0, right: 0, zIndex: 50,
      transition: 'background 0.45s ease, backdrop-filter 0.45s ease, border-color 0.45s ease',
      // Over a hero photo the bar is see-through; everywhere else (light page
      // backgrounds, or scrolled past the photo) it is solid so white text stays readable
      background: frosted ? 'rgba(26,40,35,0.94)' : 'transparent',
      backdropFilter: frosted ? 'blur(12px)' : 'blur(0px)',
      WebkitBackdropFilter: frosted ? 'blur(12px)' : 'blur(0px)',
      borderBottom: frosted ? '1px solid rgba(255,255,255,0.1)' : '1px solid transparent',
    }}>
      <div className="pm-nav__bar">

        {/* Left: brand + links (links only on wide screens) */}
        <div className="pm-nav__left">
          <Link to="/" className="pm-nav__brand">PHDMusafir</Link>
          <div className="pm-nav__links pm-nav--wide">
            {links}
            {editImagesBtn}
          </div>
        </div>

        {/* Right: search, socials, account */}
        <div className="pm-nav__right">
          <div className="pm-nav-social pm-nav--wide" aria-label="Social links">
            {socialIcons}
            {searchBtn}
          </div>

          <div className="pm-nav__divider pm-nav--wide" />

          {isLoggedIn ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Link
                to="/profile"
                className="pm-nav__profile"
                aria-label="Your profile"
                title="Your profile"
              >
                {avatar}
                <span className="pm-nav__name">{user?.name?.split(' ')[0]}</span>
              </Link>

              <button
                onClick={handleLogout}
                title="Sign out"
                aria-label="Sign out"
                className="pm-nav__logout pm-nav--wide"
              >
                <FiLogOut />
              </button>
            </div>
          ) : (
            <Link to="/login" className="pm-nav__signin">
              <FiLogIn style={{ fontSize: '1rem' }} />
              Sign In
            </Link>
          )}

          {/* Menu button — narrow screens only */}
          <button
            type="button"
            className="pm-nav__menu-btn pm-nav--narrow"
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={menuOpen}
            aria-controls="pm-nav-menu"
            onClick={() => setMenuOpen((o) => !o)}
          >
            {menuOpen ? <FiX /> : <FiMenu />}
          </button>
        </div>
      </div>

      {/* Drop-down menu — narrow screens only */}
      {menuOpen && (
        <div id="pm-nav-menu" className="pm-nav__menu pm-nav--narrow">
          <div className="pm-nav__menu-links">
            {links}
            <Link to="/search" className="pm-nav-link" style={{ color: 'rgba(255,255,255,0.75)' }}>
              <FiSearch /> Search
            </Link>
            {isLoggedIn && (
              <Link to="/profile" className="pm-nav-link" style={{ color: 'rgba(255,255,255,0.75)' }}>
                <FiUser /> Profile
              </Link>
            )}
          </div>
          {editImagesBtn && <div style={{ marginTop: '0.75rem' }}>{editImagesBtn}</div>}
          {socialIcons.length > 0 && (
            <div className="pm-nav-social" style={{ marginTop: '0.9rem' }}>{socialIcons}</div>
          )}
          {isLoggedIn && (
            <button type="button" onClick={handleLogout} className="pm-nav__menu-logout">
              <FiLogOut /> Sign out
            </button>
          )}
        </div>
      )}
    </nav>
  );
}

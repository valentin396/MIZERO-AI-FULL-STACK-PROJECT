import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../services/auth.jsx';
import { useLanguage } from '../services/language.jsx';
import Logo from './Logo.jsx';

const LANGS = [
  ['en', '🇬🇧', 'English'],
  ['rw', '🇷🇼', 'Kinyarwanda'],
  ['fr', '🇫🇷', 'Français'],
];

const NAV_HEIGHT = 80; // px — kept in sync with App.jsx's <main> top padding

export default function Nav() {
  const { user, logout } = useAuth();
  const { lang, setLang, t } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const langMenuRef = useRef(null);
  const initial = user?.name?.trim()?.[0]?.toUpperCase() || '?';

  const isHome = location.pathname === '/';
  const transparent = isHome && !scrolled;

  useEffect(() => {
    function onScroll() {
      setScrolled(window.scrollY > 24);
    }
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    function onClickOutside(e) {
      if (langMenuRef.current && !langMenuRef.current.contains(e.target)) setLangOpen(false);
    }
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  function closeMenu() {
    setMenuOpen(false);
  }

  const linkColor = transparent ? 'text-white/90 hover:text-white' : 'text-ink/70 hover:text-hills';
  const iconColor = transparent ? 'text-white' : 'text-ink';
  const currentLang = LANGS.find(([code]) => code === lang) || LANGS[0];

  return (
    <header
      className={`fixed top-0 inset-x-0 z-50 transition-colors duration-300 ${
        transparent ? 'bg-transparent' : 'bg-white/85 backdrop-blur-md shadow-soft border-b border-line'
      }`}
      style={{ height: NAV_HEIGHT }}
    >
      <div className="rw-stripes h-1" />
      <div className="max-w-6xl mx-auto px-6 h-[calc(100%-4px)] flex items-center justify-between gap-6">
        {/* Brand */}
        <Link to="/" onClick={closeMenu} className="flex items-center gap-2 shrink-0">
          <Logo light={transparent} tagline={t('brand_tagline')} />
        </Link>

        {/* Center nav */}
        <nav className={`hidden md:flex items-center gap-7 text-sm font-medium ${linkColor} transition-colors`}>
          <Link to="/" className="transition-colors">{t('nav_home')}</Link>
          <Link to="/how-it-works" className="transition-colors">{t('nav_how')}</Link>
          <Link to="/about" className="transition-colors">{t('nav_about')}</Link>
          <Link to="/contact" className="transition-colors">{t('nav_contact')}</Link>
        </nav>

        {/* Right side */}
        <div className="hidden md:flex items-center gap-4">
          <div className="relative" ref={langMenuRef}>
            <button
              onClick={() => setLangOpen((o) => !o)}
              className={`flex items-center gap-1.5 text-sm font-medium px-3 py-1.5 rounded-xl border transition-colors ${
                transparent ? 'text-white/90 border-white/25 hover:bg-white/10' : 'text-ink border-line hover:border-hills hover:bg-paper'
              }`}
            >
              <span>🇷🇼</span>
              <span className="hidden lg:inline">Rwanda</span>
              <svg width="10" height="10" viewBox="0 0 12 8" fill="none" className={langOpen ? 'rotate-180 transition-transform' : 'transition-transform'}>
                <path d="M1 1.5L6 6.5L11 1.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
            {langOpen && (
              <div className="absolute right-0 mt-2 w-44 bg-white border border-line rounded-xl shadow-lift py-1.5 text-sm animate-pop-in">
                {LANGS.map(([code, flag, label]) => (
                  <button
                    key={code}
                    onClick={() => { setLang(code); setLangOpen(false); }}
                    className={`w-full flex items-center gap-2 px-3 py-2 text-left hover:bg-paper transition-colors ${lang === code ? 'text-hills font-semibold' : 'text-ink'}`}
                  >
                    <span>{flag}</span>{label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {user ? (
            <>
              <Link to="/dashboard/notifications" aria-label={t('side_notifications')} className={`w-10 h-10 rounded-xl flex items-center justify-center ${iconColor} ${transparent ? 'hover:bg-white/10' : 'hover:bg-paper hover:text-hills'} transition-colors`}>
                <BellIcon />
              </Link>
              <Link to="/dashboard/profile" className="w-9 h-9 rounded-full bg-gradient-to-br from-hills-light to-hills-dark text-white flex items-center justify-center text-sm font-bold shrink-0 ring-2 ring-white/70">
                {initial}
              </Link>
              <button
                onClick={() => { logout(); navigate('/'); }}
                className="btn-primary"
              >
                {t('nav_logout')}
              </button>
            </>
          ) : (
            <Link
              to="/login"
              className="btn-primary whitespace-nowrap"
            >
              {t('nav_login')} / {t('nav_signup')}
            </Link>
          )}
        </div>

        <button
          onClick={() => setMenuOpen((v) => !v)}
          aria-label={menuOpen ? 'Close menu' : 'Open menu'}
          className={`md:hidden text-2xl w-10 h-10 rounded-xl flex items-center justify-center ${iconColor} ${transparent ? 'hover:bg-white/10' : 'hover:bg-paper'}`}
        >
          {menuOpen ? '✕' : '☰'}
        </button>
      </div>

      {menuOpen && (
        <div className="md:hidden border-t border-line px-6 py-4 flex flex-col gap-4 text-sm bg-white shadow-lift animate-fade-up">
          <nav className="flex flex-col gap-3 text-ink">
            <Link to="/" onClick={closeMenu} className="font-medium hover:text-hills">{t('nav_home')}</Link>
            <Link to="/how-it-works" onClick={closeMenu} className="font-medium hover:text-hills">{t('nav_how')}</Link>
            <Link to="/about" onClick={closeMenu} className="font-medium hover:text-hills">{t('nav_about')}</Link>
            <Link to="/contact" onClick={closeMenu} className="font-medium hover:text-hills">{t('nav_contact')}</Link>
            <Link to="/search" onClick={closeMenu} className="font-medium hover:text-hills">{t('nav_browse')}</Link>
            <Link to="/map" onClick={closeMenu} className="font-medium hover:text-hills">{t('nav_map')}</Link>
            {user && (
              <>
                <Link to="/dashboard" onClick={closeMenu} className="font-medium hover:text-hills">{t('nav_dashboard')}</Link>
                <Link to="/dashboard/notifications" onClick={closeMenu} className="font-medium hover:text-hills">🔔 {t('side_notifications')}</Link>
              </>
            )}
          </nav>

          <div className="flex gap-2">
            {LANGS.map(([code, flag]) => (
              <button key={code} onClick={() => setLang(code)}
                className={`text-xs w-8 h-8 rounded-full flex items-center justify-center transition-colors ${
                  lang === code ? 'bg-hills/15 ring-2 ring-hills' : 'opacity-50 hover:opacity-100'
                }`}>
                {flag}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3 pt-3 border-t border-line">
            {user ? (
              <>
                <span className="w-8 h-8 rounded-full bg-gradient-to-br from-hills-light to-hills-dark text-white flex items-center justify-center text-xs font-bold">
                  {initial}
                </span>
                <button onClick={() => { logout(); navigate('/'); closeMenu(); }} className="text-clay font-semibold hover:underline">
                  {t('nav_logout')}
                </button>
              </>
            ) : (
              <Link to="/login" onClick={closeMenu} className="btn-primary">
                {t('nav_login')} / {t('nav_signup')}
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
}

function BellIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
      <path d="M13.73 21a2 2 0 0 1-3.46 0" />
    </svg>
  );
}

export { NAV_HEIGHT };

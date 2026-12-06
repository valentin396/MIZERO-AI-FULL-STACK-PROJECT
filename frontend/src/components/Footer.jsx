import { Link } from 'react-router-dom';
import Logo from './Logo.jsx';
import { useLanguage } from '../services/language.jsx';

// Photographers whose work appears on the site (see public/images/).
const CREDITS = [
  ['UN Photo', 'https://www.unmultimedia.org/photo/'],
  ['Faustin Nkurunziza, Nduwa Siachaba, Jax, Christian Nzayisenga / Pexels', 'https://www.pexels.com'],
  ['Protais Benjamin Mugenzi, Aleksandrs Karevs, charlesdeluvio, David Švihovec, Jakob Owens, Oliur, Sayan Majhi, Shutter Speed / Unsplash', 'https://unsplash.com'],
  ['PAKUTASO', 'https://www.pakutaso.com'],
  ['Rwanda Nziza', null],
  ['LesFreslonBaladeurs', null],
  ['RCA', null],
  ['Wikimedia Commons', 'https://commons.wikimedia.org'],
];

export default function Footer() {
  const year = new Date().getFullYear();
  const { t } = useLanguage();

  return (
    <footer className="mt-auto bg-hills-dark text-white/80">
      <div className="rw-stripes h-1.5" />
      <div className="max-w-6xl mx-auto px-6 py-12 grid sm:grid-cols-2 md:grid-cols-3 gap-10 text-sm">
        <div>
          <Logo light />
          <p className="mt-4 text-sm text-white/60 leading-relaxed max-w-xs">
            An AI-assisted lost-and-found platform for Rwanda — helping people reunite with
            lost belongings through smart matching, not luck.
          </p>
        </div>

        <div>
          <p className="font-semibold text-white mb-3">Platform</p>
          <ul className="space-y-2 text-sm">
            <li><Link to="/how-it-works" className="text-white/70 hover:text-white transition-colors">How it Works</Link></li>
            <li><Link to="/about" className="text-white/70 hover:text-white transition-colors">About</Link></li>
            <li><Link to="/map" className="text-white/70 hover:text-white transition-colors">Map</Link></li>
            <li><Link to="/search" className="text-white/70 hover:text-white transition-colors">Browse</Link></li>
          </ul>
        </div>

        <div>
          <p className="font-semibold text-white mb-3">Legal &amp; Contact</p>
          <ul className="space-y-2 text-sm">
            <li><Link to="/privacy" className="text-white/70 hover:text-white transition-colors">Privacy Policy</Link></li>
            <li><Link to="/terms" className="text-white/70 hover:text-white transition-colors">Terms of Use</Link></li>
            <li><Link to="/contact" className="text-white/70 hover:text-white transition-colors">Contact</Link></li>
            <li>
              <a
                href="https://github.com/valentin396/MIZERO-AI-FULL-STACK-PROJECT"
                target="_blank"
                rel="noopener noreferrer"
                className="text-white/70 hover:text-white transition-colors"
              >
                GitHub repo
              </a>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="max-w-6xl mx-auto px-6 py-4 text-xs text-white/45 text-center">
          © {year} MIZERO. A graduation project — not a commercial or law-enforcement service.
          <p className="mt-2 text-[11px] leading-relaxed text-white/35">
            {t('footer_photo_credits')}:{' '}
            {CREDITS.map(([name, href], i) => (
              <span key={name}>
                {i > 0 && ' · '}
                {href ? (
                  <a href={href} target="_blank" rel="noopener noreferrer" className="hover:text-white/70 underline-offset-2 hover:underline">{name}</a>
                ) : name}
              </span>
            ))}
            . {t('footer_photo_privacy')}
          </p>
        </div>
      </div>
    </footer>
  );
}

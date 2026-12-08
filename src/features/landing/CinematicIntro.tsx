import { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUpRight, Compass, Menu, Moon, Pause, Play, Sun, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { AquaPulseLogo } from '@/components/brand/AquaPulseLogo';
import { useLiquidGlass } from '@/components/layout/useLiquidGlass';
import { DotGridField } from '@/components/motion/DotGridField';
import { HeroAtmosphere } from './HeroAtmosphere';
import './cinematic.css';

const navigation = [
  { label: 'Platform', target: '#platform' },
  { label: 'Explore', target: '/explore' },
  { label: 'Community', target: '/community' },
  { label: 'Research', target: '/research' },
];

interface CinematicIntroProps {
  launchRoute: string;
  accountLabel?: string;
  darkWorkspace: boolean;
  reducedMotion: boolean;
  toggleTheme: () => void;
  onReport: () => void;
}

export function CinematicIntro({
  launchRoute, accountLabel, darkWorkspace, reducedMotion, toggleTheme, onReport,
}: CinematicIntroProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [paused, setPaused] = useState(false);
  const [visible, setVisible] = useState(true);
  const [videoFailed, setVideoFailed] = useState(false);
  const heroRef = useRef<HTMLElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const navGlassRef = useLiquidGlass(
    { scale: -52, chroma: 3, border: 0.14, blur: 16, radius: 999, fallbackBlur: 18 },
    !reducedMotion,
  );
  const videoEnabled = !reducedMotion && !videoFailed;

  useEffect(() => {
    if (!heroRef.current || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    observer.observe(heroRef.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video?.canPlayType('video/mp4')) return;
    const syncPlayback = () => {
      if (paused || !visible || document.hidden) {
        if (!video.paused) video.pause();
      } else {
        void video.play().catch((error: DOMException) => {
          if (error.name === 'AbortError' || !video.paused) return;
          setPaused(true);
        });
      }
    };
    syncPlayback();
    document.addEventListener('visibilitychange', syncPlayback);
    return () => document.removeEventListener('visibilitychange', syncPlayback);
  }, [paused, visible, videoEnabled]);

  return (
    <>
      <a className="cinematic-skip" href="#landing-main">Skip to content</a>
      <header ref={navGlassRef} className="cinematic-nav">
        <Link className="cinematic-brand" to="/" aria-label="AquaPulse home">
          <AquaPulseLogo size="sm" variant={darkWorkspace ? 'dark' : 'light'} />
        </Link>
        <nav aria-label="Primary navigation" className="cinematic-desktop-links">
          {navigation.map(({ label, target }) => target.startsWith('#')
            ? <a href={target} key={target}>{label}</a>
            : <Link to={target} key={target}>{label}</Link>)}
        </nav>
        <div className="cinematic-nav-actions">
          <button
            type="button"
            className="cinematic-glass cinematic-icon cinematic-theme"
            onClick={toggleTheme}
            aria-label={darkWorkspace ? 'Use light content and workspace theme' : 'Use dark content and workspace theme'}
          >
            {darkWorkspace ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />}
          </button>
          <Link to="/sign-in" className="cinematic-account">{accountLabel ?? 'Sign in'}</Link>
          <Link to={launchRoute} className="cinematic-glass cinematic-launch">
            Launch app <ArrowUpRight size={16} aria-hidden="true" />
          </Link>
          <button
            ref={menuButton}
            type="button"
            className="cinematic-glass cinematic-icon cinematic-menu"
            aria-expanded={menuOpen}
            aria-controls={menuOpen ? 'cinematic-mobile-links' : undefined}
            aria-label={menuOpen ? 'Close navigation' : 'Open navigation'}
            onClick={() => setMenuOpen((open) => !open)}
            onKeyDown={(event) => { if (event.key === 'Escape') setMenuOpen(false); }}
          >
            {menuOpen ? <X size={19} aria-hidden="true" /> : <Menu size={19} aria-hidden="true" />}
          </button>
        </div>
        {menuOpen && (
          <nav
            id="cinematic-mobile-links"
            className="cinematic-mobile-links"
            aria-label="Mobile navigation"
            onKeyDown={(event) => {
              if (event.key !== 'Escape') return;
              setMenuOpen(false);
              menuButton.current?.focus();
            }}
          >
            {navigation.map(({ label, target }) => target.startsWith('#')
              ? <a href={target} key={target} onClick={() => setMenuOpen(false)}>{label}</a>
              : <Link to={target} key={target} onClick={() => setMenuOpen(false)}>{label}</Link>)}
            <Link to="/sign-in" onClick={() => setMenuOpen(false)}>{accountLabel ?? 'Sign in'}</Link>
            <button type="button" onClick={toggleTheme}>{darkWorkspace ? 'Light theme' : 'Dark theme'}</button>
          </nav>
        )}
      </header>

      <section ref={heroRef} id="landing-main" tabIndex={-1} className="cinematic-hero" aria-labelledby="cinematic-title">
        <div className="cinematic-media" aria-hidden="true">
          {videoEnabled && (
            <video
              ref={videoRef}
              muted
              loop
              playsInline
              preload="metadata"
              poster="/media/river-poster.webp"
              src="/media/river-loop.mp4"
              onError={() => setVideoFailed(true)}
            />
          )}
        </div>
        <div className="cinematic-shade" aria-hidden="true" />
        <div className="cinematic-shade-light" aria-hidden="true" />
        {!reducedMotion && (
          <DotGridField
            className="cinematic-grid"
            spacing={31}
            radius={1.35}
            maxDisplacement={23}
            dotColor={darkWorkspace ? 'rgba(255, 237, 217, 0.14)' : 'rgba(41, 71, 71, 0.18)'}
            accentColor="rgba(255, 170, 113, 0.98)"
          />
        )}
        <HeroAtmosphere />
        <div className="cinematic-frame" aria-hidden="true" />
        <div className="cinematic-content">
          <p className="cinematic-kicker"><span /> Civic water intelligence</p>
          <h1 id="cinematic-title">
            <span className="hero-headline-row"><span>Every drop </span></span>
            <span className="hero-headline-row"><span>tells a story<b>.</b></span></span>
          </h1>
          <p className="cinematic-description">
            Report water issues, see what your neighbours are experiencing, and follow how Jabalpur responds.
          </p>
          <div className="cinematic-hero-links">
            <a className="cinematic-glass cinematic-primary" href="#command-input" onClick={onReport}>
              Describe a water issue <ArrowUpRight size={18} aria-hidden="true" />
            </a>
            <Link className="cinematic-glass" to="/explore">
              <Compass size={17} aria-hidden="true" /> Explore Jabalpur
            </Link>
          </div>
        </div>
        <div className="cinematic-foot">
          <div><span className="cinematic-status" /> Jabalpur, India <span className="cinematic-foot-note">/ Demonstration</span></div>
          <div className="cinematic-foot-actions">
            {videoEnabled && (
              <button type="button" className="cinematic-glass cinematic-icon" onClick={() => setPaused((value) => !value)}
                aria-label={paused ? 'Play background motion' : 'Pause background motion'}>
                {paused ? <Play size={16} aria-hidden="true" /> : <Pause size={16} aria-hidden="true" />}
              </button>
            )}
            <a href="#services" className="cinematic-glass cinematic-icon cinematic-scroll" aria-label="Scroll to platform overview">
              <ArrowDown size={17} aria-hidden="true" />
            </a>
          </div>
        </div>
      </section>

      <section id="services" aria-labelledby="cinematic-services-title" className="cinematic-services">
        <div>
          <span className="cinematic-rule" aria-hidden="true" />
          <h2 id="cinematic-services-title">From the tap<br />to the city.</h2>
        </div>
        <div>
          <ol>
            <li><span>01</span><a href="#command-input" onClick={onReport}>Report</a></li>
            <li><span>02</span><Link to="/community">Corroborate</Link></li>
            <li><span>03</span><a href="#intelligence">Respond</a></li>
          </ol>
          <p>A dry tap can be a household problem or a neighbourhood outage. AquaPulse connects local observations with shared incidents so residents can see what’s happening and operators can decide where to respond.</p>
        </div>
      </section>
    </>
  );
}


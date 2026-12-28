import { Menu, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { useAuth } from '../../auth/useAuth';
import { Logo } from '../../components/Logo';
import { OrbCanvas } from '../../components/orb/OrbCanvas';
import type { Orb, OrbMood } from '../../components/orb/orbScene';
import { FAILURES, INTRO, LOOP, REPO } from './content';
import { Preview } from './Preview';
import { Sequence } from './Sequence';
import { Simulator } from './Simulator';
import { FIRST_POSE, useLandingMotion } from './useLandingMotion';
import 'lenis/dist/lenis.css';
import '../../styles/data.css';
import '../../styles/landing.css';

const LINKS = [
  { href: '#how', label: 'How it decides' },
  { href: '#policy', label: 'Try the policy' },
  { href: '#console', label: 'Console' },
  { href: '#failures', label: 'Reliability' },
];

function TopNav() {
  const { session } = useAuth();
  const [solid, setSolid] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const onScroll = () => setSolid(window.scrollY > 40);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <header className={`top-nav ${solid || open ? 'top-nav-solid glass' : ''} ${open ? 'top-nav-open' : ''}`}>
      <a href="#top" className="top-nav-logo" aria-label="FraudGuard, back to the top"><Logo /></a>
      <nav id="site-menu" className="top-nav-links" aria-label="Main">
        {LINKS.map((l) => <a key={l.href} href={l.href} onClick={() => setOpen(false)}>{l.label}</a>)}
      </nav>
      <div className="top-nav-actions">
        {session ? <Link className="btn btn-primary" to="/app">Open the console</Link> : (
          <><Link className="btn btn-quiet top-nav-signin" to="/signin">Sign in</Link><Link className="btn btn-primary" to="/signin">Get started</Link></>
        )}
      </div>
      <button type="button" className="icon-btn top-nav-menu" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} aria-controls="site-menu" onClick={() => setOpen((o) => !o)}>{open ? <X size={21} /> : <Menu size={21} />}</button>
    </header>
  );
}

export default function Landing() {
  const page = useRef<HTMLDivElement>(null);
  const orb = useRef<Orb | null>(null);
  const [mood, setMood] = useState<OrbMood>('calm');
  const [firstPose] = useState(() => ({ ...FIRST_POSE() }));
  const ready = useCallback((created: Orb) => {
    orb.current = created;
  }, []);
  useLandingMotion(page, orb);

  useEffect(() => {
    document.title = 'FraudGuard: every payment gets a decision, and a reason';
  }, []);

  return (
    <div className="landing" ref={page} id="top">
      <a className="skip-link" href="#main">Skip to content</a>
      <OrbCanvas className="landing-orb" mood={mood} pose={firstPose} onReady={ready} />
      <TopNav />
      <main id="main">
        <section className="hero" data-orb="hero">
          <h1 data-split>Every payment gets a decision. Every decision gets a reason.</h1>
          <div className="hero-after" data-after-title>
            <p>FraudGuard checks each payment against fraud rules and a machine-learning model, then tells your analysts in plain words why it was approved, held or blocked.</p>
            <div className="actions"><Link className="btn btn-primary btn-large" to="/signin">Get started</Link><a className="btn btn-large" href="#policy">Try the policy</a></div>
          </div>
        </section>

        <section className="intro" data-orb="intro" aria-label="Why reasons matter"><p data-lit>{INTRO}</p></section>

        <section className="how" id="how" data-orb="how">
          <h2 data-split>One payment, from arrival to answer</h2>
          <Sequence />
        </section>

        <section className="policy-section" id="policy" data-orb="policy">
          <div className="section-intro"><h2 data-split>Change the payment. Watch the decision change.</h2><p>These are the rules and limits the server uses. Try to get a payment blocked, then try to get past it.</p></div>
          <Simulator onMood={setMood} />
        </section>

        <section className="console-section" id="console" data-orb="console">
          <h2 data-split>Built for the person who has to say yes or no</h2>
          <Preview />
        </section>

        <section className="failures-section" id="failures" data-orb="failures">
          <div className="section-intro"><h2 data-split>What happens when something breaks</h2><p>Each of these was tried on purpose, with a script anyone can run again.</p></div>
          <ul className="failures">{FAILURES.map((f) => <li key={f.when}><h3>{f.when}</h3><p>{f.then}</p></li>)}</ul>
          <p className="measured">With 50 payments arriving every second, 95 in 100 were accepted within <strong className="num">12 ms</strong> and decided within <strong className="num">0.23 s</strong>.</p>
          <p className="muted measured-note">Measured on one laptop with synthetic traffic, so it is not a promise about production. <a className="text-link" href={`${REPO}/blob/main/docs/performance.md`}>How it was measured</a></p>
        </section>

        <section className="loop-section" id="learning" data-orb="loop">
          <h2 data-split>Your analysts teach the next model</h2>
          <ol className="loop">{LOOP.map((l) => <li key={l.title}><h3>{l.title}</h3><p>{l.text}</p></li>)}</ol>
        </section>

        <section className="start" data-orb="start">
          <h2 data-split>Open one decision and see if you agree</h2>
          <p>Sign in with a demo account. There is nothing to set up.</p>
          <div className="actions"><Link className="btn btn-primary btn-large" to="/signin">Get started</Link><a className="btn btn-large" href={REPO}>Read the source</a></div>
        </section>
      </main>
      <footer className="footer">
        <div><Logo /><p>A learning project that runs on synthetic payments. It is not a certified fraud product.</p></div>
        <nav aria-label="This page"><h2>This page</h2>{LINKS.map((l) => <a key={l.href} href={l.href}>{l.label}</a>)}</nav>
        <nav aria-label="Documentation"><h2>Documentation</h2><a href={`${REPO}/blob/main/docs/architecture.md`}>Architecture</a><a href={`${REPO}/blob/main/docs/decision-policy.md`}>Decision policy</a><a href={`${REPO}/blob/main/docs/performance.md`}>Performance</a><a href={REPO}>GitHub</a></nav>
      </footer>
    </div>
  );
}

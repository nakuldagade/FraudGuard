import { useEffect } from 'react';
import { Link, useRouteError } from 'react-router';
import { Logo } from '../components/Logo';
import { OrbStill } from '../components/orb/OrbStill';
import '../styles/data.css';
import '../styles/public.css';

// Also what a crash or a page that failed to download ends up on
export default function NotFound() {
  const error = useRouteError() as Error | undefined;
  useEffect(() => {
    document.title = `${error ? 'Something went wrong' : 'Page not found'} | FraudGuard`;
  }, [error]);
  return (
    <main className="lost">
      <Link to="/" aria-label="FraudGuard, home"><Logo /></Link>
      <div className="orb lost-orb" aria-hidden="true"><OrbStill /></div>
      <h1>{error ? 'This page stopped working' : 'There is no page here'}</h1>
      <p className="muted">{error ? 'Reload it. If that does not help, go back to the overview.' : 'The address may have a typo, or the page has moved.'}</p>
      <div className="actions">
        {error && <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>Reload</button>}
        <Link className="btn" to="/app" reloadDocument={!!error}>Go to the overview</Link>
      </div>
    </main>
  );
}

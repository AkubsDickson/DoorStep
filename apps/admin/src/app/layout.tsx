import type { Metadata } from 'next';
import Link from 'next/link';
import './globals.css';

export const metadata: Metadata = {
  title: 'Doorstep Ops Admin',
  description: 'Doorstep campus delivery operations dashboard — Phase 1 verification & audit',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const envName = process.env.NEXT_PUBLIC_APP_ENV ?? process.env.APP_ENV ?? 'local';

  return (
    <html lang="en">
      <body>
        <a href="#main-content" className="skip-link">
          Skip to main content
        </a>
        <header className="ds-header">
          <div>
            <strong>doorstep ops</strong>{' '}
            <span className="ds-badge ds-badge-warn">Phase 1 • {envName}</span>
          </div>
          <nav aria-label="Primary" className="ds-nav">
            <Link href="/">Overview</Link>
            <Link href="/ops">Ops &amp; KPIs</Link>
            <Link href="/pilot">Closed Pilot</Link>
            <Link href="/verification">Verification Queue</Link>
            <Link href="/jobs">Jobs &amp; Timeline</Link>
            <Link href="/disputes">Disputes</Link>
            <Link href="/finance">Finance</Link>
            <Link href="/audit-logs">Audit Logs</Link>
            <Link href="/health">Staging Health</Link>
            <Link href="/login">Admin MFA Login</Link>
          </nav>
        </header>
        <main id="main-content" tabIndex={-1} className="ds-main">
          {children}
        </main>
      </body>
    </html>
  );
}

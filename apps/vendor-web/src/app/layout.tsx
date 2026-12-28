import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Doorstep Vendor Web (Phase 0)',
  description: 'Doorstep vendor counter web fallback — Phase 0 shell',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const envName = process.env.NEXT_PUBLIC_APP_ENV ?? process.env.APP_ENV ?? 'local';
  return (
    <html lang="en">
      <body>
        <header className="ds-header">
          <strong>doorstep vendor</strong>
          <span className="ds-badge">Phase 0 Shell • {envName}</span>
        </header>
        <main className="ds-main">{children}</main>
      </body>
    </html>
  );
}

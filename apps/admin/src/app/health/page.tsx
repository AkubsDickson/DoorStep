import type { HealthResponseDto } from '@doorstep/api-contracts';

export const dynamic = 'force-dynamic';

async function fetchApiHealth(): Promise<{ data: HealthResponseDto | null; error: string | null }> {
  const apiUrl = process.env.API_INTERNAL_URL ?? process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';
  try {
    const res = await fetch(`${apiUrl}/api/v1/health`, { cache: 'no-store' });
    if (!res.ok) {
      return { data: null, error: `API returned HTTP ${res.status}` };
    }
    const data = (await res.json()) as HealthResponseDto;
    return { data, error: null };
  } catch {
    return { data: null, error: `Could not reach API at ${apiUrl}/api/v1/health` };
  }
}

export default async function HealthPage() {
  const { data, error } = await fetchApiHealth();

  return (
    <section className="ds-card">
      <h1>Staging &amp; Service Health</h1>
      {error ? (
        <div role="alert" className="ds-card" style={{ borderColor: 'var(--ds-color-alert-red)' }}>
          <span className="ds-badge" style={{ background: '#fdecec', color: 'var(--ds-color-alert-red)' }}>
            Unreachable
          </span>
          <p>{error}</p>
        </div>
      ) : data ? (
        <div>
          <p>
            <span className="ds-badge ds-badge-ok">✓ API Healthy ({data.environment})</span>
          </p>
          <ul>
            <li><strong>Service:</strong> {data.service} v{data.version}</li>
            <li><strong>Phase:</strong> {data.phase}</li>
            <li><strong>Checked (UTC):</strong> {data.timestampUtc}</li>
            <li><strong>PostgreSQL / PostGIS:</strong> {data.checks.database}</li>
            <li><strong>Redis / BullMQ:</strong> {data.checks.redis}</li>
            <li><strong>Private Object Storage:</strong> {data.checks.objectStorage}</li>
            <li><strong>Error Tracking (Sentry):</strong> {data.checks.errorTracking}</li>
          </ul>
        </div>
      ) : null}
    </section>
  );
}

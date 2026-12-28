import Link from 'next/link';

const PHASE_0_MODULES = [
  { name: 'Verification Queue', status: 'Phase 1', note: 'Stepper ID & vendor licence review' },
  { name: 'Live Jobs & Map', status: 'Phase 2 / 4', note: 'Active campus deliveries & timers' },
  { name: 'Finance & Reconciliation', status: 'Phase 3 / 5', note: 'Paystack webhooks & ledger' },
  { name: 'Disputes & Support', status: 'Phase 5', note: 'Evidence viewer & guarantee pool' },
  { name: 'Campus Zones & Pricing', status: 'Phase 1 / 2', note: 'UG Legon blocks & route matrix' },
] as const;

export default function AdminHomePage() {
  return (
    <div>
      <section className="ds-card">
        <h1>Doorstep Operations Shell (Phase 0)</h1>
        <p>
          <strong>Tagline:</strong> Delivered by a student heading your way.
        </p>
        <p>
          This is the Phase 0 admin foundation shell. No real student, vendor, or payment data is
          stored or displayed here.
        </p>
        <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', marginTop: '1rem' }}>
          <Link href="/health" className="ds-btn ds-btn-primary">
            View Staging Health
          </Link>
          <Link href="/login" className="ds-btn ds-btn-secondary">
            Test Admin MFA Login Shell
          </Link>
        </div>
      </section>

      <section className="ds-card">
        <h2>Planned Operations Modules</h2>
        <table>
          <caption>Upcoming phases for Doorstep Operations</caption>
          <thead>
            <tr>
              <th scope="col" style={{ textAlign: 'left', padding: '0.5rem' }}>Module</th>
              <th scope="col" style={{ textAlign: 'left', padding: '0.5rem' }}>Target Phase</th>
              <th scope="col" style={{ textAlign: 'left', padding: '0.5rem' }}>Scope</th>
            </tr>
          </thead>
          <tbody>
            {PHASE_0_MODULES.map((item) => (
              <tr key={item.name}>
                <td style={{ padding: '0.5rem' }}><strong>{item.name}</strong></td>
                <td style={{ padding: '0.5rem' }}>{item.status}</td>
                <td style={{ padding: '0.5rem' }}>{item.note}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}

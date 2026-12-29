'use client';

import Link from 'next/link';
import { useEffect, useState, FormEvent } from 'react';
import { formatPesewasToGhs } from '@doorstep/design-tokens';

interface DailyReport {
  reportDateUtc: string;
  hasRealData: boolean;
  metrics: {
    totalJobsCreated: number;
    completedJobsCount: number;
    completionRatePercent: number;
    disputeRatePercent: number;
    completedDoorstepGrossPesewas: number;
    completedStepperEarningsPesewas: number;
    guaranteePoolReservePesewas: number;
  };
  reconciliation: {
    ledgerBalanced: boolean;
    totalCollectedPesewas: number;
    totalRefundedPesewas: number;
  };
  openIncidentsCount: number;
}

interface IncidentItem {
  id: string;
  severity: string;
  category: string;
  summary: string;
  owner: string;
  status: string;
}

export default function ClosedPilotConsolePage() {
  const [token, setToken] = useState<string | null>(null);
  const [report, setReport] = useState<DailyReport | null>(null);
  const [incidents, setIncidents] = useState<IncidentItem[]>([]);
  const [csvOutput, setCsvOutput] = useState<string | null>(null);
  const [severity, setSeverity] = useState<'sev1_critical' | 'sev2_high' | 'sev3_medium' | 'sev4_low'>('sev3_medium');
  const [category, setCategory] = useState('operations');
  const [summary, setSummary] = useState('');
  const [owner, setOwner] = useState('Dickson');

  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

  async function loadPilotData(authToken: string) {
    const headers = { Authorization: `Bearer ${authToken}` };
    const [rRes, iRes] = await Promise.all([
      fetch(`${apiUrl}/api/v1/admin/pilot/reports/daily`, { headers }),
      fetch(`${apiUrl}/api/v1/admin/pilot/incidents`, { headers }),
    ]);
    if (rRes.ok) setReport((await rRes.json()) as DailyReport);
    if (iRes.ok) setIncidents((await iRes.json()) as IncidentItem[]);
  }

  useEffect(() => {
    const stored = sessionStorage.getItem('doorstep_admin_token');
    setToken(stored);
    if (stored) {
      void loadPilotData(stored);
    }
  }, []);

  async function exportCsv() {
    if (!token) return;
    const res = await fetch(`${apiUrl}/api/v1/admin/pilot/reports/daily.csv`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      setCsvOutput(await res.text());
    }
  }

  async function handleLogIncident(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!token) return;
    const res = await fetch(`${apiUrl}/api/v1/admin/pilot/incidents`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ severity, category, summary, owner }),
    });
    if (res.ok) {
      setSummary('');
      await loadPilotData(token);
    }
  }

  if (!token) {
    return (
      <section className="ds-card">
        <h1>Closed Pilot Console</h1>
        <p>Sign in with Admin MFA first to view daily pilot reports and log incidents.</p>
        <Link href="/login" className="ds-btn ds-btn-primary">
          Go to Admin MFA Login
        </Link>
      </section>
    );
  }

  return (
    <div>
      <section className="ds-card" style={{ fontVariantNumeric: 'tabular-nums' }}>
        <h1>Closed Pilot Daily Report</h1>
        <p>
          <strong>Pilot Corridor:</strong> Pent, Evandy, Bani, TF + Night Market &amp; Bush Canteen
          (07:00–23:00 Africa/Accra). Empty metrics stay zero until real deliveries occur.
        </p>
        {report && (
          <div>
            <ul>
              <li><strong>Date (UTC):</strong> {report.reportDateUtc}</li>
              <li><strong>Jobs Created / Completed:</strong> {report.metrics.totalJobsCreated} / {report.metrics.completedJobsCount} ({report.metrics.completionRatePercent}%)</li>
              <li><strong>Collected / Refunded:</strong> {formatPesewasToGhs(report.reconciliation.totalCollectedPesewas)} / {formatPesewasToGhs(report.reconciliation.totalRefundedPesewas)}</li>
              <li><strong>Stepper Earnings / Doorstep Gross:</strong> {formatPesewasToGhs(report.metrics.completedStepperEarningsPesewas)} / {formatPesewasToGhs(report.metrics.completedDoorstepGrossPesewas)}</li>
              <li><strong>Guarantee Pool Reserve:</strong> {formatPesewasToGhs(report.metrics.guaranteePoolReservePesewas)}</li>
              <li><strong>Ledger Balanced:</strong> {report.reconciliation.ledgerBalanced ? 'Yes' : 'NO'}</li>
              <li><strong>Open Incidents:</strong> {report.openIncidentsCount}</li>
            </ul>
            <button type="button" className="ds-btn ds-btn-primary" onClick={() => void exportCsv()}>
              Export Daily CSV
            </button>
          </div>
        )}
        {csvOutput && (
          <pre
            style={{
              marginTop: '1rem',
              padding: '0.75rem',
              background: 'var(--ds-color-paper)',
              overflowX: 'auto',
              fontSize: '0.85rem',
            }}
          >
            {csvOutput}
          </pre>
        )}
      </section>

      <section className="ds-card">
        <h2>Pilot Incident Log ({incidents.length})</h2>
        <form onSubmit={handleLogIncident} method="POST">
          <div className="ds-field">
            <label htmlFor="inc-sev">Severity</label>
            <select
              id="inc-sev"
              value={severity}
              onChange={(e) => setSeverity(e.target.value as typeof severity)}
              style={{ minHeight: '48px', padding: '0.5rem' }}
            >
              <option value="sev1_critical">SEV-1 Critical (Safety / Outage)</option>
              <option value="sev2_high">SEV-2 High</option>
              <option value="sev3_medium">SEV-3 Medium</option>
              <option value="sev4_low">SEV-4 Low</option>
            </select>
          </div>
          <div className="ds-field">
            <label htmlFor="inc-cat">Category</label>
            <input id="inc-cat" type="text" required value={category} onChange={(e) => setCategory(e.target.value)} />
          </div>
          <div className="ds-field">
            <label htmlFor="inc-summary">Incident summary</label>
            <input id="inc-summary" type="text" required minLength={5} value={summary} onChange={(e) => setSummary(e.target.value)} />
          </div>
          <div className="ds-field">
            <label htmlFor="inc-owner">Owner</label>
            <input id="inc-owner" type="text" required value={owner} onChange={(e) => setOwner(e.target.value)} />
          </div>
          <button type="submit" className="ds-btn ds-btn-primary">
            Log Pilot Incident
          </button>
        </form>
      </section>
    </div>
  );
}

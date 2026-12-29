'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { formatPesewasToGhs } from '@doorstep/design-tokens';

interface OpsFlags {
  paymentsEnabled: boolean;
  rainModeActive: boolean;
  rainModeExpiresAtUtc: string | null;
  pharmacyCategoryEnabled: boolean;
  sameDirectionBatchingEnabled: boolean;
  zoneNorthPilotEnabled: boolean;
  zoneMarketPilotEnabled: boolean;
  serviceNoticeBanner: string | null;
}

interface OpsAlert {
  code: string;
  severity: 'critical' | 'warning';
  message: string;
  runbookRef: string;
}

interface PilotMetrics {
  totalJobsCreated: number;
  completedJobsCount: number;
  cancelledJobsCount: number;
  disputedJobsCount: number;
  completionRatePercent: number;
  disputeRatePercent: number;
  completedDeliveryFeeGmvPesewas: number;
  completedStepperEarningsPesewas: number;
  completedDoorstepGrossPesewas: number;
  totalCollectedPesewas: number;
  totalRefundedPesewas: number;
  ledgerBalanced: boolean;
  guaranteePoolReservePesewas: number;
  activeAlertsCount: number;
}

export default function OpsCommandCenterPage() {
  const [token, setToken] = useState<string | null>(null);
  const [flags, setFlags] = useState<OpsFlags | null>(null);
  const [alerts, setAlerts] = useState<OpsAlert[]>([]);
  const [metrics, setMetrics] = useState<PilotMetrics | null>(null);
  const [reason, setReason] = useState('Operations pilot control update');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

  async function refreshAll(authToken: string) {
    const headers = { Authorization: `Bearer ${authToken}` };
    const [fRes, aRes, mRes] = await Promise.all([
      fetch(`${apiUrl}/api/v1/admin/ops/flags`, { headers }),
      fetch(`${apiUrl}/api/v1/admin/ops/alerts`, { headers }),
      fetch(`${apiUrl}/api/v1/admin/metrics/pilot`, { headers }),
    ]);
    if (fRes.ok) setFlags((await fRes.json()) as OpsFlags);
    if (aRes.ok) setAlerts((await aRes.json()) as OpsAlert[]);
    if (mRes.ok) setMetrics((await mRes.json()) as PilotMetrics);
  }

  useEffect(() => {
    const stored = sessionStorage.getItem('doorstep_admin_token');
    setToken(stored);
    if (stored) {
      void refreshAll(stored);
    }
  }, []);

  async function toggleFlag(patch: Partial<OpsFlags>) {
    if (!token) return;
    const res = await fetch(`${apiUrl}/api/v1/admin/ops/flags`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ ...patch, reason }),
    });
    if (res.ok) {
      setStatusMessage('Operational flag updated and audit-logged.');
      await refreshAll(token);
    }
  }

  async function runDrill(drill: 'payment_outage' | 'matching_starvation' | 'clear_all') {
    if (!token) return;
    const res = await fetch(`${apiUrl}/api/v1/admin/ops/drills/simulate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ drill }),
    });
    if (res.ok) {
      setStatusMessage(`Executed drill: ${drill}`);
      await refreshAll(token);
    }
  }

  if (!token) {
    return (
      <section className="ds-card">
        <h1>Operations Command Center</h1>
        <p>Sign in with Admin MFA first to manage live pilot controls, alerts, and KPIs.</p>
        <Link href="/login" className="ds-btn ds-btn-primary">
          Go to Admin MFA Login
        </Link>
      </section>
    );
  }

  return (
    <div>
      <section className="ds-card">
        <h1>Operations Command Center</h1>
        {statusMessage && (
          <div role="status" aria-live="polite" className="ds-card" style={{ background: 'var(--ds-color-paper)' }}>
            {statusMessage}
          </div>
        )}
        {alerts.length === 0 ? (
          <span className="ds-badge ds-badge-ok">✓ No Active Alerts</span>
        ) : (
          <div role="alert">
            {alerts.map((al) => (
              <div
                key={al.code}
                className="ds-card"
                style={{ borderColor: 'var(--ds-color-alert-red)', marginBottom: '0.75rem' }}
              >
                <strong>[{al.severity.toUpperCase()}] {al.code}:</strong> {al.message}
                <div style={{ fontSize: '0.85rem', color: 'var(--ds-color-muted-grey)' }}>
                  Runbook: {al.runbookRef}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {metrics && (
        <section className="ds-card" style={{ fontVariantNumeric: 'tabular-nums' }}>
          <h2>Pilot KPIs &amp; Unit Economics (Zero PII)</h2>
          <ul>
            <li><strong>Jobs Created / Completed / Disputed:</strong> {metrics.totalJobsCreated} / {metrics.completedJobsCount} / {metrics.disputedJobsCount}</li>
            <li><strong>Completion Rate / Dispute Rate:</strong> {metrics.completionRatePercent}% / {metrics.disputeRatePercent}%</li>
            <li><strong>Completed Delivery Fee GMV:</strong> {formatPesewasToGhs(metrics.completedDeliveryFeeGmvPesewas)}</li>
            <li><strong>Stepper Earnings Released:</strong> {formatPesewasToGhs(metrics.completedStepperEarningsPesewas)}</li>
            <li><strong>Doorstep Gross Revenue:</strong> {formatPesewasToGhs(metrics.completedDoorstepGrossPesewas)}</li>
            <li><strong>Guarantee Pool Reserve:</strong> {formatPesewasToGhs(metrics.guaranteePoolReservePesewas)}</li>
            <li><strong>Ledger Balanced:</strong> {metrics.ledgerBalanced ? 'Yes (Debits = Credits)' : 'IMBALANCE'}</li>
          </ul>
        </section>
      )}

      {flags && (
        <section className="ds-card">
          <h2>Feature Flags, Kill-Switches &amp; Drills</h2>
          <div className="ds-field">
            <label htmlFor="ops-reason">Audit reason for operational change</label>
            <input
              id="ops-reason"
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>
          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
            <button
              type="button"
              className="ds-btn ds-btn-primary"
              onClick={() => void toggleFlag({ paymentsEnabled: !flags.paymentsEnabled })}
            >
              {flags.paymentsEnabled ? 'Pause Payments (Outage Switch)' : 'Resume Payments'}
            </button>
            <button
              type="button"
              className="ds-btn ds-btn-secondary"
              onClick={() => void toggleFlag({ rainModeActive: !flags.rainModeActive })}
            >
              {flags.rainModeActive ? 'Disable Rain Mode' : 'Enable Rain Mode (60m)'}
            </button>
            <button
              type="button"
              className="ds-btn ds-btn-secondary"
              onClick={() => void toggleFlag({ pharmacyCategoryEnabled: !flags.pharmacyCategoryEnabled })}
            >
              {flags.pharmacyCategoryEnabled ? 'Pause Pharmacy Category' : 'Enable Pharmacy Category'}
            </button>
          </div>

          <h3>Staging Readiness Drills</h3>
          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="ds-btn ds-btn-secondary"
              onClick={() => void runDrill('payment_outage')}
            >
              Simulate Payment Outage Drill
            </button>
            <button
              type="button"
              className="ds-btn ds-btn-secondary"
              onClick={() => void runDrill('matching_starvation')}
            >
              Simulate Matching Starvation Drill
            </button>
            <button
              type="button"
              className="ds-btn ds-btn-primary"
              onClick={() => void runDrill('clear_all')}
            >
              Clear Drills
            </button>
          </div>
        </section>
      )}
    </div>
  );
}

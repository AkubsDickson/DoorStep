'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { formatPesewasToGhs } from '@doorstep/design-tokens';

interface ReconciliationData {
  ledger: {
    balanced: boolean;
    totalDebitsPesewas: number;
    totalCreditsPesewas: number;
    entryCount: number;
  };
  totals: {
    confirmedPaymentsCount: number;
    totalCollectedPesewas: number;
    totalRefundedPesewas: number;
    openExceptionsCount: number;
  };
  payments: Array<{
    id: string;
    jobId: string;
    publicCode: string;
    provider: string;
    providerReference: string;
    amountPesewas: number;
    status: string;
  }>;
  refunds: Array<{
    id: string;
    jobId: string;
    amountPesewas: number;
    reasonCode: string;
    reasonDetail: string;
    status: string;
    providerRefundReference: string;
  }>;
  exceptions: Array<{
    id: string;
    providerReference: string;
    exceptionType: string;
    expectedAmountPesewas: number | null;
    receivedAmountPesewas: number | null;
    status: string;
    details: string;
  }>;
}

export default function FinanceReconciliationPage() {
  const [token, setToken] = useState<string | null>(null);
  const [data, setData] = useState<ReconciliationData | null>(null);
  const [refundReason, setRefundReason] = useState('Cancelled before pickup — full delivery + service refund');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

  async function loadReconciliation(authToken: string) {
    const res = await fetch(`${apiUrl}/api/v1/admin/finance/reconciliation`, {
      headers: { Authorization: `Bearer ${authToken}` },
    });
    if (res.ok) {
      setData((await res.json()) as ReconciliationData);
    }
  }

  useEffect(() => {
    const stored = sessionStorage.getItem('doorstep_admin_token');
    setToken(stored);
    if (stored) {
      void loadReconciliation(stored);
    }
  }, []);

  async function handleRefund(jobId: string) {
    if (!token) return;
    const res = await fetch(`${apiUrl}/api/v1/admin/jobs/${jobId}/refund`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        reasonCode: 'CANCELLED_PRE_PICKUP',
        reasonDetail: refundReason,
      }),
    });
    if (res.ok) {
      setStatusMessage(`Refund processed for job ${jobId}. Reversing ledger entries posted.`);
      await loadReconciliation(token);
    } else {
      setStatusMessage(`Could not refund job ${jobId}.`);
    }
  }

  if (!token) {
    return (
      <section className="ds-card">
        <h1>Finance Reconciliation</h1>
        <p>Sign in with Admin MFA first to inspect ledger balances, refunds, and exceptions.</p>
        <Link href="/login" className="ds-btn ds-btn-primary">
          Go to Admin MFA Login
        </Link>
      </section>
    );
  }

  return (
    <div>
      <section className="ds-card" style={{ fontVariantNumeric: 'tabular-nums' }}>
        <h1>Finance &amp; Ledger Reconciliation</h1>
        {statusMessage && (
          <div role="status" aria-live="polite" className="ds-card" style={{ background: 'var(--ds-color-paper)' }}>
            {statusMessage}
          </div>
        )}
        {data ? (
          <div>
            <p>
              <span className={`ds-badge ${data.ledger.balanced ? 'ds-badge-ok' : 'ds-badge-warn'}`}>
                {data.ledger.balanced ? '✓ Ledger Balanced (Debits = Credits)' : '⚠ Ledger Imbalance'}
              </span>
            </p>
            <ul>
              <li><strong>Total Debits / Credits:</strong> {formatPesewasToGhs(data.ledger.totalDebitsPesewas)} / {formatPesewasToGhs(data.ledger.totalCreditsPesewas)} ({data.ledger.entryCount} entries)</li>
              <li><strong>Confirmed Payments:</strong> {data.totals.confirmedPaymentsCount} ({formatPesewasToGhs(data.totals.totalCollectedPesewas)})</li>
              <li><strong>Total Refunded:</strong> {formatPesewasToGhs(data.totals.totalRefundedPesewas)}</li>
              <li><strong>Open Exceptions:</strong> {data.totals.openExceptionsCount}</li>
            </ul>
            <div className="ds-field" style={{ marginTop: '1rem' }}>
              <label htmlFor="refund-reason">Refund reason (required for audit log)</label>
              <input
                id="refund-reason"
                type="text"
                value={refundReason}
                onChange={(e) => setRefundReason(e.target.value)}
              />
            </div>
          </div>
        ) : (
          <p>Loading reconciliation data...</p>
        )}
      </section>

      {data && (
        <>
          <section className="ds-card">
            <h2>Payments ({data.payments.length})</h2>
            {data.payments.length === 0 ? (
              <p>No payments initialised yet.</p>
            ) : (
              <table>
                <caption>Mobile Money collections</caption>
                <thead>
                  <tr>
                    <th scope="col">Job</th>
                    <th scope="col">Reference</th>
                    <th scope="col">Amount</th>
                    <th scope="col">Status</th>
                    <th scope="col">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {data.payments.map((p) => (
                    <tr key={p.id}>
                      <td><strong>{p.publicCode}</strong></td>
                      <td>{p.providerReference}</td>
                      <td>{formatPesewasToGhs(p.amountPesewas)}</td>
                      <td><span className="ds-badge ds-badge-warn">{p.status}</span></td>
                      <td>
                        {p.status === 'confirmed' ? (
                          <button
                            type="button"
                            className="ds-btn ds-btn-secondary"
                            onClick={() => void handleRefund(p.jobId)}
                          >
                            Refund Full
                          </button>
                        ) : (
                          '—'
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>

          <section className="ds-card">
            <h2>Payment Exception Queue ({data.exceptions.length})</h2>
            {data.exceptions.length === 0 ? (
              <p>No payment exceptions.</p>
            ) : (
              <table>
                <caption>Unmatched, wrong-amount, or late payment exceptions</caption>
                <thead>
                  <tr>
                    <th scope="col">Type</th>
                    <th scope="col">Reference</th>
                    <th scope="col">Details</th>
                    <th scope="col">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {data.exceptions.map((ex) => (
                    <tr key={ex.id}>
                      <td><strong>{ex.exceptionType}</strong></td>
                      <td>{ex.providerReference}</td>
                      <td>{ex.details}</td>
                      <td>{ex.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        </>
      )}
    </div>
  );
}

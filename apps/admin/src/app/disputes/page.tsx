'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { formatPesewasToGhs } from '@doorstep/design-tokens';

interface DisputeItem {
  id: string;
  jobId: string;
  category: string;
  description: string;
  slaTargetMinutes: number;
  earningsHeldPesewas: number;
  status: string;
  resolutionOutcome: string | null;
  resolutionReason: string | null;
}

export default function AdminDisputesPage() {
  const [token, setToken] = useState<string | null>(null);
  const [disputes, setDisputes] = useState<DisputeItem[]>([]);
  const [reason, setReason] = useState('Reviewed pickup photo, seal status, and timeline evidence');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

  async function loadDisputes(authToken: string) {
    const res = await fetch(`${apiUrl}/api/v1/admin/disputes`, {
      headers: { Authorization: `Bearer ${authToken}` },
    });
    if (res.ok) {
      setDisputes((await res.json()) as DisputeItem[]);
    }
  }

  useEffect(() => {
    const stored = sessionStorage.getItem('doorstep_admin_token');
    setToken(stored);
    if (stored) {
      void loadDisputes(stored);
    }
  }, []);

  async function resolveDispute(
    disputeId: string,
    outcome: 'release_to_stepper' | 'refund_recipient_no_stepper_pay',
  ) {
    if (!token) return;
    const res = await fetch(`${apiUrl}/api/v1/admin/disputes/${disputeId}/resolve`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ outcome, reason }),
    });
    if (res.ok) {
      setStatusMessage(`Dispute ${disputeId.slice(0, 8)} resolved (${outcome}). Audit log recorded.`);
      await loadDisputes(token);
    } else {
      setStatusMessage('Failed to resolve dispute.');
    }
  }

  if (!token) {
    return (
      <section className="ds-card">
        <h1>Disputes &amp; Trust</h1>
        <p>Sign in with Admin MFA first to manage disputes and earnings holds.</p>
        <Link href="/login" className="ds-btn ds-btn-primary">
          Go to Admin MFA Login
        </Link>
      </section>
    );
  }

  return (
    <section className="ds-card">
      <h1>Disputes Centre ({disputes.length})</h1>
      {statusMessage && (
        <div role="status" aria-live="polite" className="ds-card" style={{ background: 'var(--ds-color-paper)' }}>
          {statusMessage}
        </div>
      )}
      <div className="ds-field">
        <label htmlFor="dispute-reason">Resolution reason (required for audit trail &amp; appeal)</label>
        <input
          id="dispute-reason"
          type="text"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
      </div>
      {disputes.length === 0 ? (
        <p>No disputes opened.</p>
      ) : (
        <table>
          <caption>Active and resolved delivery disputes</caption>
          <thead>
            <tr>
              <th scope="col">Category / SLA</th>
              <th scope="col">Held Earnings</th>
              <th scope="col">Status</th>
              <th scope="col">Actions</th>
            </tr>
          </thead>
          <tbody>
            {disputes.map((d) => (
              <tr key={d.id}>
                <td>
                  <strong>{d.category}</strong> (SLA {d.slaTargetMinutes}m)
                  <div style={{ fontSize: '0.85rem' }}>{d.description}</div>
                </td>
                <td>{formatPesewasToGhs(d.earningsHeldPesewas)}</td>
                <td><span className="ds-badge ds-badge-warn">{d.status}</span></td>
                <td style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                  {d.status === 'open' ? (
                    <>
                      <button
                        type="button"
                        className="ds-btn ds-btn-primary"
                        onClick={() => void resolveDispute(d.id, 'release_to_stepper')}
                      >
                        Release to Stepper
                      </button>
                      <button
                        type="button"
                        className="ds-btn ds-btn-secondary"
                        onClick={() => void resolveDispute(d.id, 'refund_recipient_no_stepper_pay')}
                      >
                        Refund Recipient
                      </button>
                    </>
                  ) : (
                    d.resolutionOutcome ?? 'Resolved'
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

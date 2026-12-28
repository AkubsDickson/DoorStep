'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

interface StepperCaseSummary {
  id: string;
  legalName: string;
  hallOrHostel: string;
  block: string;
  transportMode: string;
  status: string;
  decisionReason: string | null;
}

interface VendorCaseSummary {
  id: string;
  name: string;
  category: string;
  pickupLandmark: string;
  status: string;
  allowsMedicine: boolean;
  decisionReason: string | null;
}

export default function VerificationQueuePage() {
  const [token, setToken] = useState<string | null>(null);
  const [steppers, setSteppers] = useState<StepperCaseSummary[]>([]);
  const [vendors, setVendors] = useState<VendorCaseSummary[]>([]);
  const [reason, setReason] = useState('Documents and details verified in staging review');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

  async function loadQueues(authToken: string) {
    try {
      const [sRes, vRes] = await Promise.all([
        fetch(`${apiUrl}/api/v1/admin/verification/queue`, {
          headers: { Authorization: `Bearer ${authToken}` },
        }),
        fetch(`${apiUrl}/api/v1/admin/vendors/queue`, {
          headers: { Authorization: `Bearer ${authToken}` },
        }),
      ]);
      if (sRes.ok) setSteppers((await sRes.json()) as StepperCaseSummary[]);
      if (vRes.ok) setVendors((await vRes.json()) as VendorCaseSummary[]);
    } catch {
      setStatusMessage('Failed to load verification queues from API.');
    }
  }

  useEffect(() => {
    const stored = sessionStorage.getItem('doorstep_admin_token');
    setToken(stored);
    if (stored) {
      void loadQueues(stored);
    }
  }, []);

  async function handleDecision(
    kind: 'verification' | 'vendors',
    id: string,
    action: 'approve' | 'reject' | 'request-more-evidence',
  ) {
    if (!token) return;
    const res = await fetch(`${apiUrl}/api/v1/admin/${kind}/${id}/${action}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ reason }),
    });
    if (res.ok) {
      setStatusMessage(`Updated ${kind} record ${id} (${action}). Audit log recorded.`);
      await loadQueues(token);
    } else {
      setStatusMessage(`Failed to update ${kind} record ${id}.`);
    }
  }

  if (!token) {
    return (
      <section className="ds-card">
        <h1>Verification Queue</h1>
        <p>Sign in with Admin MFA first to review Stepper and vendor applications.</p>
        <Link href="/login" className="ds-btn ds-btn-primary">
          Go to Admin MFA Login
        </Link>
      </section>
    );
  }

  return (
    <div>
      <section className="ds-card">
        <h1>Verification Queues</h1>
        <p>Approve, reject, or request more evidence. Every decision writes an immutable audit log.</p>
        {statusMessage && (
          <div role="status" aria-live="polite" className="ds-card" style={{ background: 'var(--ds-color-paper)' }}>
            {statusMessage}
          </div>
        )}
        <div className="ds-field">
          <label htmlFor="decision-reason">Decision reason (required for audit log)</label>
          <input
            id="decision-reason"
            type="text"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            required
          />
        </div>
      </section>

      <section className="ds-card">
        <h2>Stepper Applications ({steppers.length})</h2>
        {steppers.length === 0 ? (
          <p>No Stepper applications submitted yet.</p>
        ) : (
          <table>
            <caption>Stepper verification applications</caption>
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col">Residence</th>
                <th scope="col">Status</th>
                <th scope="col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {steppers.map((s) => (
                <tr key={s.id}>
                  <td>{s.legalName}</td>
                  <td>{s.hallOrHostel} — {s.block} ({s.transportMode})</td>
                  <td><span className="ds-badge ds-badge-warn">{s.status}</span></td>
                  <td style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="ds-btn ds-btn-primary"
                      onClick={() => void handleDecision('verification', s.id, 'approve')}
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      className="ds-btn ds-btn-secondary"
                      onClick={() => void handleDecision('verification', s.id, 'request-more-evidence')}
                    >
                      More Evidence
                    </button>
                    <button
                      type="button"
                      className="ds-btn ds-btn-secondary"
                      onClick={() => void handleDecision('verification', s.id, 'reject')}
                    >
                      Reject
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="ds-card">
        <h2>Vendor Applications ({vendors.length})</h2>
        {vendors.length === 0 ? (
          <p>No vendor applications submitted yet.</p>
        ) : (
          <table>
            <caption>Vendor onboarding applications</caption>
            <thead>
              <tr>
                <th scope="col">Vendor</th>
                <th scope="col">Category / Pickup</th>
                <th scope="col">Status</th>
                <th scope="col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {vendors.map((v) => (
                <tr key={v.id}>
                  <td>{v.name}</td>
                  <td>{v.category} — {v.pickupLandmark}</td>
                  <td><span className="ds-badge ds-badge-warn">{v.status}</span></td>
                  <td style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="ds-btn ds-btn-primary"
                      onClick={() => void handleDecision('vendors', v.id, 'approve')}
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      className="ds-btn ds-btn-secondary"
                      onClick={() => void handleDecision('vendors', v.id, 'reject')}
                    >
                      Reject
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}

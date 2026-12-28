'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { formatPesewasToGhs } from '@doorstep/design-tokens';

interface AdminJobSummary {
  id: string;
  publicCode: string;
  vendorName: string;
  dropoffMeetingPoint: string;
  category: string;
  status: string;
  deliveryFeePesewas: number;
  serviceFeePesewas: number;
  stepperEarningPesewas: number;
  recipientTotalPesewas: number;
  createdAtUtc: string;
}

interface TimelineEvent {
  id: string;
  fromStatus: string | null;
  toStatus: string;
  actorRole: string;
  reason: string;
  createdAtUtc: string;
}

export default function AdminJobsPage() {
  const [token, setToken] = useState<string | null>(null);
  const [jobs, setJobs] = useState<AdminJobSummary[]>([]);
  const [selectedTimeline, setSelectedTimeline] = useState<{
    publicCode: string;
    events: TimelineEvent[];
  } | null>(null);

  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

  useEffect(() => {
    const stored = sessionStorage.getItem('doorstep_admin_token');
    setToken(stored);
    if (!stored) return;
    void fetch(`${apiUrl}/api/v1/admin/jobs`, {
      headers: { Authorization: `Bearer ${stored}` },
    })
      .then((res) => (res.ok ? res.json() : []))
      .then((data: AdminJobSummary[]) => setJobs(data))
      .catch(() => setJobs([]));
  }, [apiUrl]);

  async function inspectTimeline(job: AdminJobSummary) {
    if (!token) return;
    const res = await fetch(`${apiUrl}/api/v1/admin/jobs/${job.id}/timeline`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      const data = await res.json();
      setSelectedTimeline({ publicCode: job.publicCode, events: data.events });
    }
  }

  if (!token) {
    return (
      <section className="ds-card">
        <h1>Jobs &amp; Timeline</h1>
        <p>Sign in with Admin MFA first to inspect jobs and status timelines.</p>
        <Link href="/login" className="ds-btn ds-btn-primary">
          Go to Admin MFA Login
        </Link>
      </section>
    );
  }

  return (
    <div>
      <section className="ds-card">
        <h1>Delivery Jobs ({jobs.length})</h1>
        {jobs.length === 0 ? (
          <p>No delivery jobs created yet.</p>
        ) : (
          <table>
            <caption>Active and recent campus delivery jobs</caption>
            <thead>
              <tr>
                <th scope="col">Code</th>
                <th scope="col">Vendor → Meeting Point</th>
                <th scope="col">Total / Stepper</th>
                <th scope="col">Status</th>
                <th scope="col">Timeline</th>
              </tr>
            </thead>
            <tbody>
              {jobs.map((job) => (
                <tr key={job.id}>
                  <td><strong>{job.publicCode}</strong></td>
                  <td>{job.vendorName} → {job.dropoffMeetingPoint}</td>
                  <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {formatPesewasToGhs(job.recipientTotalPesewas)} /{' '}
                    {formatPesewasToGhs(job.stepperEarningPesewas)}
                  </td>
                  <td><span className="ds-badge ds-badge-warn">{job.status}</span></td>
                  <td>
                    <button
                      type="button"
                      className="ds-btn ds-btn-secondary"
                      onClick={() => void inspectTimeline(job)}
                    >
                      View Timeline
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {selectedTimeline && (
        <section className="ds-card">
          <h2>Status Timeline — {selectedTimeline.publicCode}</h2>
          <ol>
            {selectedTimeline.events.map((ev) => (
              <li key={ev.id} style={{ marginBlockEnd: '0.5rem' }}>
                <strong>{ev.fromStatus ?? 'START'} → {ev.toStatus}</strong> ({ev.actorRole}):{' '}
                {ev.reason} — {ev.createdAtUtc}
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}

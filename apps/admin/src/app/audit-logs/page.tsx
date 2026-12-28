'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

interface AuditEntry {
  id: string;
  actorId: string;
  actorRole: string;
  action: string;
  targetType: string;
  targetId: string;
  reason: string;
  createdAtUtc: string;
}

export default function AuditLogsPage() {
  const [token, setToken] = useState<string | null>(null);
  const [logs, setLogs] = useState<AuditEntry[]>([]);

  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

  useEffect(() => {
    const stored = sessionStorage.getItem('doorstep_admin_token');
    setToken(stored);
    if (!stored) return;
    void fetch(`${apiUrl}/api/v1/admin/audit-logs`, {
      headers: { Authorization: `Bearer ${stored}` },
    })
      .then((res) => (res.ok ? res.json() : []))
      .then((data: AuditEntry[]) => setLogs(data))
      .catch(() => setLogs([]));
  }, [apiUrl]);

  if (!token) {
    return (
      <section className="ds-card">
        <h1>Immutable Audit Logs</h1>
        <p>Sign in with Admin MFA first to view the audit trail.</p>
        <Link href="/login" className="ds-btn ds-btn-primary">
          Go to Admin MFA Login
        </Link>
      </section>
    );
  }

  return (
    <section className="ds-card">
      <h1>Immutable Audit Logs ({logs.length})</h1>
      {logs.length === 0 ? (
        <p>No audit events recorded yet.</p>
      ) : (
        <table>
          <caption>Immutable operations and verification audit log</caption>
          <thead>
            <tr>
              <th scope="col">Time (UTC)</th>
              <th scope="col">Action</th>
              <th scope="col">Role</th>
              <th scope="col">Target</th>
              <th scope="col">Reason</th>
            </tr>
          </thead>
          <tbody>
            {logs.map((entry) => (
              <tr key={entry.id}>
                <td>{entry.createdAtUtc}</td>
                <td><strong>{entry.action}</strong></td>
                <td>{entry.actorRole}</td>
                <td>{entry.targetType}:{entry.targetId.slice(0, 8)}</td>
                <td>{entry.reason}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

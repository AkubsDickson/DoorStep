import { formatPesewasToGhs } from '@doorstep/design-tokens';

export const dynamic = 'force-dynamic';

interface RecipientTrackingData {
  publicCode: string;
  vendorName: string;
  categoryLabel: string;
  pickupCluster: string;
  dropoffPlaceName: string;
  publicMeetingPoint: string;
  deliveryFeePesewas: number;
  serviceFeePesewas: number;
  recipientTotalPesewas: number;
  status: string;
  paymentExpiresAtUtc: string;
  productPaymentDisclaimer: string;
  helpContact: string;
  timeline: Array<{ status: string; reason: string; timestampUtc: string }>;
}

async function fetchTracking(
  publicCode: string,
  token?: string,
): Promise<{ data: RecipientTrackingData | null; error: string | null }> {
  if (!token) {
    return { data: null, error: 'Missing signed tracking link token.' };
  }
  const apiUrl = process.env.API_INTERNAL_URL ?? process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';
  try {
    const res = await fetch(`${apiUrl}/api/v1/recipient/jobs/${encodeURIComponent(publicCode)}`, {
      headers: { Authorization: `RecipientLink ${token}` },
      cache: 'no-store',
    });
    if (!res.ok) {
      return { data: null, error: 'This tracking link is invalid or has expired.' };
    }
    return { data: (await res.json()) as RecipientTrackingData, error: null };
  } catch {
    return { data: null, error: 'Could not reach Doorstep tracking service.' };
  }
}

export default async function RecipientTrackingPage({
  params,
  searchParams,
}: {
  params: Promise<{ publicCode: string }>;
  searchParams: Promise<{ token?: string }>;
}) {
  const { publicCode } = await params;
  const { token } = await searchParams;
  const { data, error } = await fetchTracking(publicCode, token);

  if (error || !data) {
    return (
      <section className="ds-card" role="alert">
        <h1>Tracking Link Unavailable</h1>
        <p>{error}</p>
      </section>
    );
  }

  return (
    <div>
      <section className="ds-card">
        <p style={{ margin: 0, fontWeight: 700, color: 'var(--ds-color-step-indigo)' }}>
          Order {data.publicCode} • {data.status}
        </p>
        <h1>Delivery from {data.vendorName}</h1>
        <p>
          <strong>Category:</strong> {data.categoryLabel}
        </p>
        <p>
          <strong>Public meeting point:</strong> {data.publicMeetingPoint} ({data.dropoffPlaceName})
        </p>
        <p style={{ fontSize: '0.9rem', color: 'var(--ds-color-muted-grey)' }}>
          Handover happens at the public hall/hostel entrance — never inside a room.
        </p>
      </section>

      <section className="ds-card" style={{ fontVariantNumeric: 'tabular-nums' }}>
        <h2>Delivery Payment Summary</h2>
        <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
          <li>Delivery fee: <strong>{formatPesewasToGhs(data.deliveryFeePesewas)}</strong></li>
          <li>Doorstep service fee: <strong>{formatPesewasToGhs(data.serviceFeePesewas)}</strong></li>
          <li style={{ marginTop: '0.5rem', fontSize: '1.15rem' }}>
            Total to pay by MoMo: <strong>{formatPesewasToGhs(data.recipientTotalPesewas)}</strong>
          </li>
        </ul>
        <p style={{ marginTop: '0.75rem', fontWeight: 600 }}>{data.productPaymentDisclaimer}</p>
        <p style={{ fontSize: '0.875rem', color: 'var(--ds-color-muted-grey)' }}>
          Payment window expires (UTC): {data.paymentExpiresAtUtc} • Mobile Money checkout activates
          in Phase 3.
        </p>
      </section>

      <section className="ds-card">
        <h2>Delivery Timeline</h2>
        <ol>
          {data.timeline.map((ev, idx) => (
            <li key={`${ev.timestampUtc}-${idx}`} style={{ marginBlockEnd: '0.4rem' }}>
              <strong>{ev.status}</strong> — {ev.reason} ({ev.timestampUtc})
            </li>
          ))}
        </ol>
        <p style={{ marginTop: '1rem', fontSize: '0.9rem' }}>
          <strong>Need help?</strong> {data.helpContact}
        </p>
      </section>
    </div>
  );
}

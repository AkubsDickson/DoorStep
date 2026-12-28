'use client';

import { useEffect, useState, FormEvent } from 'react';
import { formatPesewasToGhs } from '@doorstep/design-tokens';

interface PlaceOption {
  id: string;
  name: string;
  publicMeetingPoint: string;
  status: string;
}

interface QuotePreview {
  distanceBand: string;
  distanceMetres: number;
  estimatedMinutes: number;
  deliveryFeePesewas: number;
  serviceFeePesewas: number;
  stepperEarningPesewas: number;
  doorstepGrossPesewas: number;
  recipientTotalPesewas: number;
  explanation: string;
}

export default function VendorWebPostJobPage() {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

  const [vendorToken, setVendorToken] = useState('');
  const [places, setPlaces] = useState<PlaceOption[]>([]);
  const [pickupPlaceId, setPickupPlaceId] = useState('ug-pent-block-b');
  const [dropoffPlaceId, setDropoffPlaceId] = useState('ug-pent-block-b');
  const [recipientFirstName, setRecipientFirstName] = useState('');
  const [recipientPhone, setRecipientPhone] = useState('');
  const [category, setCategory] = useState('food');
  const [itemDescription, setItemDescription] = useState('');
  const [sizeBand, setSizeBand] = useState<'small' | 'medium' | 'large'>('small');
  const [valueBandGhs, setValueBandGhs] = useState<'0_50' | '51_100' | '101_200' | '201_300'>('0_50');
  const [readyInMinutes, setReadyInMinutes] = useState<0 | 10 | 20 | 30>(0);
  const [confirmations, setConfirmations] = useState({
    ordered: false,
    paidDirect: false,
    sealed: false,
    notProhibited: false,
  });
  const [quote, setQuote] = useState<QuotePreview | null>(null);
  const [createdResult, setCreatedResult] = useState<{
    publicCode: string;
    trackingUrl: string;
    smsPreview: string;
    totalPesewas: number;
  } | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    void fetch(`${apiUrl}/api/v1/campuses/ug-legon/places`)
      .then((res) => (res.ok ? res.json() : []))
      .then((data: PlaceOption[]) => setPlaces(data.filter((p) => p.status === 'active')))
      .catch(() => setPlaces([]));
  }, [apiUrl]);

  useEffect(() => {
    void fetch(`${apiUrl}/api/v1/pricing/quote`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        campusId: 'ug-legon',
        pickupPlaceId,
        dropoffPlaceId,
        sizeBand,
      }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: QuotePreview | null) => setQuote(data))
      .catch(() => setQuote(null));
  }, [apiUrl, pickupPlaceId, dropoffPlaceId, sizeBand]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setSubmitting(true);
    try {
      const idempotencyKey = `web-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const res = await fetch(`${apiUrl}/api/v1/vendor/jobs`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idempotencyKey,
          Authorization: `Bearer ${vendorToken.trim()}`,
        },
        body: JSON.stringify({
          recipientFirstName,
          recipientPhone,
          dropoffPlaceId,
          category,
          itemDescription,
          sizeBand,
          valueBandGhs,
          readyInMinutes,
          medicineClass: category === 'pharmacy' ? 'sealed_otc' : 'none',
          recipientOrderedConfirmed: confirmations.ordered,
          productPaidDirectConfirmed: confirmations.paidDirect,
          packageSealedConfirmed: confirmations.sealed,
          notProhibitedConfirmed: confirmations.notProhibited,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMessage(data?.message ?? 'Could not create job. Ensure vendor is approved.');
        return;
      }
      setCreatedResult({
        publicCode: data.job.publicCode,
        trackingUrl: data.recipientLink.trackingUrl,
        smsPreview: data.smsPreview,
        totalPesewas: data.job.recipientTotalPesewas,
      });
    } catch {
      setErrorMessage('Network error posting job to Doorstep API.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <section className="ds-card">
        <h1>Post a Delivery Job (&lt;30s)</h1>
        <p>Delivered by a student heading your way. Product payment stays direct to vendor in pilot.</p>
      </section>

      {errorMessage && (
        <div role="alert" className="ds-card" style={{ borderColor: 'var(--ds-color-alert-red)' }}>
          {errorMessage}
        </div>
      )}

      {createdResult && (
        <section className="ds-card" style={{ borderColor: 'var(--ds-color-route-teal)' }}>
          <h2>Job Posted: {createdResult.publicCode}</h2>
          <p>
            <strong>Recipient Total:</strong> {formatPesewasToGhs(createdResult.totalPesewas)}
          </p>
          <p>
            <strong>SMS / WhatsApp Preview:</strong> {createdResult.smsPreview}
          </p>
          <a
            href={createdResult.trackingUrl}
            style={{
              display: 'inline-block',
              marginTop: '0.5rem',
              fontWeight: 700,
              color: 'var(--ds-color-step-indigo)',
            }}
          >
            Open Recipient Tracking Link →
          </a>
        </section>
      )}

      <form onSubmit={handleSubmit} className="ds-card" method="POST">
        <div style={{ marginBlockEnd: '1rem' }}>
          <label htmlFor="vendor-token" style={{ display: 'block', fontWeight: 600 }}>
            Approved Vendor Bearer Token
          </label>
          <input
            id="vendor-token"
            type="text"
            required
            value={vendorToken}
            onChange={(e) => setVendorToken(e.target.value)}
            style={{ width: '100%', minHeight: '48px', padding: '0.5rem' }}
          />
        </div>

        <div style={{ display: 'grid', gap: '1rem' }}>
          <div>
            <label htmlFor="recipient-name" style={{ display: 'block', fontWeight: 600 }}>
              Recipient first name
            </label>
            <input
              id="recipient-name"
              type="text"
              autoComplete="given-name"
              required
              value={recipientFirstName}
              onChange={(e) => setRecipientFirstName(e.target.value)}
              style={{ width: '100%', minHeight: '48px', padding: '0.5rem' }}
            />
          </div>

          <div>
            <label htmlFor="recipient-phone" style={{ display: 'block', fontWeight: 600 }}>
              Recipient Ghana phone
            </label>
            <input
              id="recipient-phone"
              type="tel"
              autoComplete="tel"
              placeholder="024XXXXXXX"
              required
              value={recipientPhone}
              onChange={(e) => setRecipientPhone(e.target.value)}
              style={{ width: '100%', minHeight: '48px', padding: '0.5rem' }}
            />
          </div>

          <div>
            <label htmlFor="pickup-place" style={{ display: 'block', fontWeight: 600 }}>
              Pickup cluster (quote preview)
            </label>
            <select
              id="pickup-place"
              value={pickupPlaceId}
              onChange={(e) => setPickupPlaceId(e.target.value)}
              style={{ width: '100%', minHeight: '48px', padding: '0.5rem' }}
            >
              {places.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="dropoff-place" style={{ display: 'block', fontWeight: 600 }}>
              Drop-off hall / hostel &amp; public meeting point
            </label>
            <select
              id="dropoff-place"
              value={dropoffPlaceId}
              onChange={(e) => setDropoffPlaceId(e.target.value)}
              style={{ width: '100%', minHeight: '48px', padding: '0.5rem' }}
            >
              {places.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} — {p.publicMeetingPoint}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="category" style={{ display: 'block', fontWeight: 600 }}>
              Category
            </label>
            <select
              id="category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              style={{ width: '100%', minHeight: '48px', padding: '0.5rem' }}
            >
              <option value="food">Cooked food / drinks</option>
              <option value="provisions">Provisions / groceries</option>
              <option value="toiletries">Toiletries</option>
              <option value="stationery">Stationery / printing</option>
              <option value="laundry">Sealed laundry</option>
              <option value="pharmacy">Sealed OTC pharmacy only</option>
            </select>
          </div>

          <div>
            <label htmlFor="item-desc" style={{ display: 'block', fontWeight: 600 }}>
              Short sealed package description
            </label>
            <input
              id="item-desc"
              type="text"
              required
              placeholder="e.g. 1 sealed yoghurt parfait pack"
              value={itemDescription}
              onChange={(e) => setItemDescription(e.target.value)}
              style={{ width: '100%', minHeight: '48px', padding: '0.5rem' }}
            />
          </div>

          <div>
            <label htmlFor="size-band" style={{ display: 'block', fontWeight: 600 }}>
              Size / weight band
            </label>
            <select
              id="size-band"
              value={sizeBand}
              onChange={(e) => setSizeBand(e.target.value as 'small' | 'medium' | 'large')}
              style={{ width: '100%', minHeight: '48px', padding: '0.5rem' }}
            >
              <option value="small">Small (≤2kg, 1 sealed bag) — +GH₵0.00</option>
              <option value="medium">Medium (&gt;2–5kg) — +GH₵2.00</option>
              <option value="large">Large (&gt;5–10kg) — +GH₵4.00</option>
            </select>
          </div>

          <div>
            <label htmlFor="value-band" style={{ display: 'block', fontWeight: 600 }}>
              Declared value band (max GH₵300 in pilot)
            </label>
            <select
              id="value-band"
              value={valueBandGhs}
              onChange={(e) =>
                setValueBandGhs(e.target.value as '0_50' | '51_100' | '101_200' | '201_300')
              }
              style={{ width: '100%', minHeight: '48px', padding: '0.5rem' }}
            >
              <option value="0_50">GH₵0–50</option>
              <option value="51_100">GH₵51–100</option>
              <option value="101_200">GH₵101–200</option>
              <option value="201_300">GH₵201–300</option>
            </select>
          </div>

          <div>
            <label htmlFor="ready-time" style={{ display: 'block', fontWeight: 600 }}>
              Ready time
            </label>
            <select
              id="ready-time"
              value={readyInMinutes}
              onChange={(e) => setReadyInMinutes(Number(e.target.value) as 0 | 10 | 20 | 30)}
              style={{ width: '100%', minHeight: '48px', padding: '0.5rem' }}
            >
              <option value={0}>Ready now</option>
              <option value={10}>In 10 minutes</option>
              <option value={20}>In 20 minutes</option>
              <option value={30}>In 30 minutes</option>
            </select>
          </div>
        </div>

        {quote && (
          <div
            className="ds-card"
            style={{
              marginTop: '1rem',
              background: 'var(--ds-color-paper)',
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            <strong>Server Price Preview (Band {quote.distanceBand})</strong>
            <p style={{ marginBlock: '0.5rem' }}>{quote.explanation}</p>
            <p style={{ margin: 0 }}>
              Delivery: <strong>{formatPesewasToGhs(quote.deliveryFeePesewas)}</strong> + Service:{' '}
              <strong>{formatPesewasToGhs(quote.serviceFeePesewas)}</strong> = Recipient Total:{' '}
              <strong>{formatPesewasToGhs(quote.recipientTotalPesewas)}</strong> • Stepper Earns:{' '}
              <strong>{formatPesewasToGhs(quote.stepperEarningPesewas)}</strong>
            </p>
          </div>
        )}

        <fieldset style={{ marginTop: '1rem', borderRadius: '8px', padding: '1rem' }}>
          <legend>Mandatory Pilot Confirmations</legend>
          <div style={{ display: 'grid', gap: '0.5rem' }}>
            <label>
              <input
                type="checkbox"
                required
                checked={confirmations.ordered}
                onChange={(e) => setConfirmations((c) => ({ ...c, ordered: e.target.checked }))}
              />{' '}
              Recipient ordered this item from us by call, text, or WhatsApp.
            </label>
            <label>
              <input
                type="checkbox"
                required
                checked={confirmations.paidDirect}
                onChange={(e) => setConfirmations((c) => ({ ...c, paidDirect: e.target.checked }))}
              />{' '}
              Recipient paid me directly for the product (Stepper will not collect item cash).
            </label>
            <label>
              <input
                type="checkbox"
                required
                checked={confirmations.sealed}
                onChange={(e) => setConfirmations((c) => ({ ...c, sealed: e.target.checked }))}
              />{' '}
              Package is sealed with tamper-evident sticker/tape.
            </label>
            <label>
              <input
                type="checkbox"
                required
                checked={confirmations.notProhibited}
                onChange={(e) =>
                  setConfirmations((c) => ({ ...c, notProhibited: e.target.checked }))
                }
              />{' '}
              No prescription medicine, alcohol, cash, or prohibited items.
            </label>
          </div>
        </fieldset>

        <button
          type="submit"
          disabled={submitting}
          style={{
            marginTop: '1rem',
            width: '100%',
            minHeight: '48px',
            background: 'var(--ds-color-step-indigo)',
            color: '#fff',
            border: 'none',
            borderRadius: '8px',
            fontWeight: 700,
            fontSize: '1rem',
            cursor: 'pointer',
          }}
        >
          {submitting ? 'Sending payment link...' : 'Post Delivery & Generate Recipient Link'}
        </button>
      </form>
    </div>
  );
}

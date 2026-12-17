import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Mail,
  Plus,
  RefreshCw,
  Search,
  Send,
  X,
  XCircle,
} from 'lucide-react';
import { extractEdgeError, supabase, type DonationRow } from '../lib/supabase';
import { downloadA4ReceiptPdf } from '../lib/pdfReceipt';

const IMPACT_AREAS = [
  'Poverty Alleviation & Livelihoods (J-LEDI)',
  'Climate Resilience & NRM (J-CRI)',
  'Food, Nutrition & WASH (J-FNHI)',
  'Women, Tribal & Child Equity (J-WEI)',
  'Education, Research & Policy (J-RKPEI)',
  'Community Governance & Disaster Response (J-RIGI / J-EDRI)',
  'Where Needed Most (General Corpus)',
];

function getTodayIso(): string {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
}

export const DonationsDesk: React.FC = () => {
  const [rows, setRows] = useState<DonationRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'verified' | 'rejected'>('pending');
  const [query, setQuery] = useState('');
  const [utrDrafts, setUtrDrafts] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Manual Entry Modal
  const [showManual, setShowManual] = useState(false);
  const [mName, setMName] = useState('');
  const [mEmail, setMEmail] = useState('');
  const [mAddress, setMAddress] = useState('');
  const [mPhone, setMPhone] = useState('');
  const [mPan, setMPan] = useState('');
  const [mAmount, setMAmount] = useState('2500');
  const [mImpact, setMImpact] = useState(IMPACT_AREAS[0]);
  const [mUtr, setMUtr] = useState('');
  const [mDate, setMDate] = useState(getTodayIso);
  const [mSendEmail, setMSendEmail] = useState(true);
  const [mBusy, setMBusy] = useState(false);

  const loadDonations = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('donations')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      setFeedback({ type: 'err', text: error.message });
    } else if (data) {
      setRows(data as DonationRow[]);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadDonations();
  }, [loadDonations]);

  const runDonationAction = async (
    donation: DonationRow,
    action: 'verify_and_send' | 'verify_only' | 'reject'
  ) => {
    setBusyId(donation.id);
    setFeedback(null);
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      const { data, error } = await supabase.functions.invoke('send-donation-receipt', {
        headers: session?.access_token
          ? { Authorization: `Bearer ${session.access_token}` }
          : undefined,
        body: {
          donation_id: donation.id,
          action,
          utr_number: (utrDrafts[donation.id] ?? donation.utr_number).trim().toUpperCase(),
        },
      });

      if (error || !data?.ok) {
        const msg = await extractEdgeError(
          error,
          data,
          'Action failed. Check Edge Function deployment & secrets.'
        );
        setFeedback({ type: 'err', text: msg });
      } else {
        setFeedback({
          type: 'ok',
          text:
            action === 'verify_and_send'
              ? `Payment verified & A4 receipt (${data.receipt_number}) emailed to ${donation.donor_email}!`
              : action === 'verify_only'
              ? 'Payment marked as verified in bank records.'
              : 'Contribution marked as rejected / not received.',
        });
        await loadDonations();
      }
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Network error.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleManualCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setMBusy(true);
    setFeedback(null);
    try {
      const { data: inserted, error: insErr } = await supabase
        .from('donations')
        .insert({
          is_anonymous: false,
          donor_name: mName.trim(),
          donor_email: mEmail.trim().toLowerCase() || null,
          email_verified: Boolean(mEmail.trim()),
          donor_address: mAddress.trim() || null,
          donor_phone: mPhone.trim() || null,
          donor_pan: mPan.trim().toUpperCase() || null,
          amount: Math.max(1, Math.round(Number(mAmount) || 0)),
          impact_area: mImpact,
          needs_receipt: Boolean(mEmail.trim()),
          utr_number: mUtr.trim().toUpperCase(),
          payment_date: mDate,
          status: 'pending',
        })
        .select('*')
        .single();

      if (insErr || !inserted) {
        setFeedback({ type: 'err', text: insErr?.message || 'Could not save donation.' });
        setMBusy(false);
        return;
      }

      const row = inserted as DonationRow;
      await runDonationAction(
        row,
        mSendEmail && row.donor_email ? 'verify_and_send' : 'verify_only'
      );
      setShowManual(false);
      setMName('');
      setMEmail('');
      setMAddress('');
      setMPhone('');
      setMPan('');
      setMUtr('');
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Error saving entry.' });
    } finally {
      setMBusy(false);
    }
  };

  const pendingCount = rows.filter((r) => r.status === 'pending').length;
  const verifiedRows = rows.filter((r) => r.status === 'verified');
  const totalVerifiedAmt = verifiedRows.reduce((s, r) => s + Number(r.amount || 0), 0);
  const emailedCount = rows.filter((r) => Boolean(r.receipt_sent_at)).length;

  const filtered = rows.filter((r) => {
    if (statusFilter !== 'all' && r.status !== statusFilter) return false;
    if (!query.trim()) return true;
    const q = query.trim().toLowerCase();
    return (
      (r.donor_name || '').toLowerCase().includes(q) ||
      (r.donor_email || '').toLowerCase().includes(q) ||
      r.utr_number.toLowerCase().includes(q) ||
      (r.receipt_number || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="border border-rule bg-surface p-4 border-t-4 border-t-saffron">
          <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-ink-muted">
            PENDING BANK CHECK
          </div>
          <div className="mt-1 font-condensed text-3xl font-bold text-saffron">
            {pendingCount}
          </div>
        </div>
        <div className="border border-rule bg-surface p-4 border-t-4 border-t-emerald">
          <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-ink-muted">
            VERIFIED PAYMENTS
          </div>
          <div className="mt-1 font-condensed text-3xl font-bold text-emerald">
            {verifiedRows.length}
          </div>
        </div>
        <div className="border border-rule bg-surface p-4 border-t-4 border-t-ocean">
          <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-ink-muted">
            VERIFIED TOTAL (INR)
          </div>
          <div className="mt-1 font-condensed text-3xl font-bold text-ink">
            ₹{totalVerifiedAmt.toLocaleString('en-IN')}
          </div>
        </div>
        <div className="border border-rule bg-surface p-4 border-t-4 border-t-ocean">
          <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-ink-muted">
            A4 RECEIPTS EMAILED
          </div>
          <div className="mt-1 font-condensed text-3xl font-bold text-ocean">
            {emailedCount}
          </div>
        </div>
      </div>

      {feedback && (
        <div
          className={`border p-4 text-sm font-medium flex items-center justify-between gap-4 ${
            feedback.type === 'ok'
              ? 'border-emerald bg-surface text-emerald'
              : 'border-saffron bg-surface text-saffron'
          }`}
        >
          <span>{feedback.text}</span>
          <button type="button" onClick={() => setFeedback(null)} className="cursor-pointer">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border border-rule bg-surface p-4">
        <div className="flex flex-wrap gap-2">
          {(['pending', 'verified', 'rejected', 'all'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`px-3.5 py-2 font-mono text-[11px] uppercase tracking-[0.12em] border transition-colors cursor-pointer ${
                statusFilter === tab
                  ? 'bg-ocean border-ocean text-white font-semibold'
                  : 'bg-canvas border-rule text-ink hover:border-ocean'
              }`}
            >
              {tab === 'pending' ? `Pending (${pendingCount})` : tab}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="h-4 w-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search UTR, Name, Email..."
              className="border border-rule bg-canvas pl-9 pr-3 py-2 text-xs text-ink focus:border-ocean focus:outline-none w-56"
            />
          </div>
          <button
            type="button"
            onClick={() => void loadDonations()}
            className="inline-flex items-center gap-1.5 border border-rule bg-canvas px-3 py-2 font-mono text-[11px] uppercase text-ink hover:border-ocean cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => setShowManual(true)}
            className="inline-flex items-center gap-1.5 bg-saffron px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-white hover:bg-emerald transition-colors cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Quick Receipt by Txn ID</span>
          </button>
        </div>
      </div>

      {/* Donation Cards */}
      {loading ? (
        <div className="border border-rule bg-surface p-10 text-center font-mono text-xs text-ink-muted">
          Loading contributions from Supabase...
        </div>
      ) : filtered.length === 0 ? (
        <div className="border border-rule bg-surface p-10 text-center font-mono text-xs text-ink-muted">
          No contributions in this view.
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((item) => {
            const isBusy = busyId === item.id;
            const currentUtr = utrDrafts[item.id] ?? item.utr_number;
            return (
              <div
                key={item.id}
                className="border border-rule bg-surface p-5 sm:p-6 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-rule pb-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-white ${
                          item.status === 'verified'
                            ? 'bg-emerald'
                            : item.status === 'rejected'
                            ? 'bg-red-700'
                            : 'bg-saffron'
                        }`}
                      >
                        {item.status}
                      </span>
                      <span className="border border-rule bg-canvas px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.12em] text-ink">
                        {item.is_anonymous
                          ? 'Anonymous Gift (<= ₹2,000)'
                          : item.needs_receipt
                          ? item.donor_pan
                            ? 'Official Receipt + 80G'
                            : 'Official Receipt (Basic)'
                          : 'Direct (No Receipt)'}
                      </span>
                      {item.email_verified && (
                        <span className="font-mono text-[10px] uppercase text-emerald font-semibold">
                          ✓ Email OTP Verified
                        </span>
                      )}
                      {item.receipt_number && (
                        <span className="font-mono text-[10px] font-bold text-ocean">
                          {item.receipt_number}
                        </span>
                      )}
                    </div>
                    <h3 className="font-display text-lg sm:text-xl font-bold text-ink">
                      {item.is_anonymous
                        ? 'Anonymous Well-Wisher'
                        : item.donor_name || 'Donor'}
                    </h3>
                    <div className="text-xs text-ink-muted">
                      {item.impact_area}
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="font-condensed text-3xl font-bold text-emerald">
                      ₹{Number(item.amount).toLocaleString('en-IN')}
                    </div>
                    <div className="font-mono text-[11px] text-ink-muted">
                      Paid on: <strong className="text-ink">{item.payment_date}</strong>
                    </div>
                  </div>
                </div>

                {/* Details Grid */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                  <div>
                    <div className="font-mono text-[10px] uppercase text-ink-muted">
                      UTR / TRANSACTION ID (EDIT IF NEEDED)
                    </div>
                    <input
                      type="text"
                      value={currentUtr}
                      onChange={(e) =>
                        setUtrDrafts((prev) => ({
                          ...prev,
                          [item.id]: e.target.value.toUpperCase(),
                        }))
                      }
                      className="mt-1 w-full border border-rule bg-canvas px-2.5 py-1.5 font-mono text-xs font-bold uppercase text-ink focus:border-ocean focus:outline-none"
                    />
                  </div>
                  <div>
                    <div className="font-mono text-[10px] uppercase text-ink-muted">
                      EMAIL & PHONE
                    </div>
                    <div className="mt-1 text-ink font-medium">
                      {item.donor_email || 'Not collected'}
                    </div>
                    {item.donor_phone && (
                      <div className="text-ink-muted">{item.donor_phone}</div>
                    )}
                  </div>
                  <div>
                    <div className="font-mono text-[10px] uppercase text-ink-muted">
                      ADDRESS {item.donor_pan ? '& PAN (80G)' : ''}
                    </div>
                    <div className="mt-1 text-ink">
                      {item.donor_address || 'Anonymous — not collected'}
                    </div>
                    {item.donor_pan && (
                      <div className="font-mono font-bold text-ocean mt-0.5">
                        PAN: {item.donor_pan}
                      </div>
                    )}
                  </div>
                </div>

                {/* Actions */}
                <div className="pt-3 border-t border-rule flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    {item.needs_receipt && item.donor_email && item.status !== 'rejected' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void runDonationAction(item, 'verify_and_send')}
                        className="inline-flex items-center gap-2 bg-emerald px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-white hover:bg-ocean disabled:opacity-50 transition-colors cursor-pointer"
                      >
                        <Send className="h-3.5 w-3.5" />
                        <span>
                          {isBusy
                            ? 'Sending...'
                            : item.receipt_sent_at
                            ? 'Re-Email A4 Receipt'
                            : 'Verify Payment & Email A4 Receipt'}
                        </span>
                      </button>
                    )}

                    {item.status === 'pending' && !item.needs_receipt && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void runDonationAction(item, 'verify_only')}
                        className="inline-flex items-center gap-2 bg-ocean px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-white hover:bg-emerald disabled:opacity-50 transition-colors cursor-pointer"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Confirm Payment Received</span>
                      </button>
                    )}

                    {!item.is_anonymous && (
                      <button
                        type="button"
                        onClick={() => void downloadA4ReceiptPdf(item)}
                        className="inline-flex items-center gap-1.5 border border-rule bg-canvas px-3.5 py-2 font-mono text-[11px] uppercase text-ink hover:border-ocean cursor-pointer"
                      >
                        <Download className="h-3.5 w-3.5 text-saffron" />
                        <span>Download A4 PDF</span>
                      </button>
                    )}
                  </div>

                  {item.status === 'pending' && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void runDonationAction(item, 'reject')}
                      className="inline-flex items-center gap-1.5 border border-rule px-3 py-2 font-mono text-[11px] uppercase text-red-500 hover:border-red-500 cursor-pointer"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      <span>Not Received / Reject</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Manual Offline / Direct Receipt Modal */}
      {showManual && (
        <div
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
          onClick={() => setShowManual(false)}
        >
          <form
            onSubmit={handleManualCreate}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg border border-rule bg-surface border-t-4 border-t-saffron p-6 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-rule pb-3">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-saffron">
                  MANUAL BANK / UPI RECEIPT
                </div>
                <h2 className="font-display text-lg font-bold text-ink">
                  Issue A4 Receipt by Transaction ID
                </h2>
              </div>
              <button type="button" onClick={() => setShowManual(false)} className="cursor-pointer">
                <X className="h-5 w-5 text-ink-muted" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-mono text-[10px] uppercase text-ink-muted mb-1">
                  Transaction / UTR ID *
                </label>
                <input
                  required
                  value={mUtr}
                  onChange={(e) => setMUtr(e.target.value)}
                  placeholder="UTR / Bank Ref"
                  className="w-full border border-rule bg-canvas px-3 py-2 font-mono text-xs uppercase text-ink"
                />
              </div>
              <div>
                <label className="block font-mono text-[10px] uppercase text-ink-muted mb-1">
                  Amount (INR) *
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={mAmount}
                  onChange={(e) => setMAmount(e.target.value)}
                  className="w-full border border-rule bg-canvas px-3 py-2 font-mono text-xs text-ink"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-mono text-[10px] uppercase text-ink-muted mb-1">
                  Donor Name *
                </label>
                <input
                  required
                  value={mName}
                  onChange={(e) => setMName(e.target.value)}
                  placeholder="Full Name"
                  className="w-full border border-rule bg-canvas px-3 py-2 text-xs text-ink"
                />
              </div>
              <div>
                <label className="block font-mono text-[10px] uppercase text-ink-muted mb-1">
                  Donor Email (For A4 Receipt)
                </label>
                <input
                  type="email"
                  value={mEmail}
                  onChange={(e) => setMEmail(e.target.value)}
                  placeholder="donor@example.com"
                  className="w-full border border-rule bg-canvas px-3 py-2 text-xs text-ink"
                />
              </div>
            </div>

            <div>
              <label className="block font-mono text-[10px] uppercase text-ink-muted mb-1">
                Address
              </label>
              <input
                value={mAddress}
                onChange={(e) => setMAddress(e.target.value)}
                placeholder="City / Full Address"
                className="w-full border border-rule bg-canvas px-3 py-2 text-xs text-ink"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-mono text-[10px] uppercase text-ink-muted mb-1">
                  Payment Date *
                </label>
                <input
                  type="date"
                  required
                  value={mDate}
                  onChange={(e) => setMDate(e.target.value)}
                  className="w-full border border-rule bg-canvas px-3 py-2 font-mono text-xs text-ink"
                />
              </div>
              <div>
                <label className="block font-mono text-[10px] uppercase text-ink-muted mb-1">
                  Phone (Optional)
                </label>
                <input
                  value={mPhone}
                  onChange={(e) => setMPhone(e.target.value)}
                  className="w-full border border-rule bg-canvas px-3 py-2 text-xs text-ink"
                />
              </div>
              <div>
                <label className="block font-mono text-[10px] uppercase text-ink-muted mb-1">
                  PAN (Optional 80G)
                </label>
                <input
                  maxLength={10}
                  value={mPan}
                  onChange={(e) => setMPan(e.target.value.toUpperCase())}
                  className="w-full border border-rule bg-canvas px-3 py-2 font-mono text-xs uppercase text-ink"
                />
              </div>
            </div>

            <div>
              <label className="block font-mono text-[10px] uppercase text-ink-muted mb-1">
                Impact Area
              </label>
              <select
                value={mImpact}
                onChange={(e) => setMImpact(e.target.value)}
                className="w-full border border-rule bg-canvas px-3 py-2 text-xs text-ink"
              >
                {IMPACT_AREAS.map((area) => (
                  <option key={area} value={area}>
                    {area}
                  </option>
                ))}
              </select>
            </div>

            <label className="flex items-center gap-2 text-xs text-ink cursor-pointer">
              <input
                type="checkbox"
                checked={mSendEmail}
                onChange={(e) => setMSendEmail(e.target.checked)}
              />
              <Mail className="h-3.5 w-3.5 text-ocean" />
              <span>Email A4 PDF Receipt immediately upon saving</span>
            </label>

            <button
              type="submit"
              disabled={mBusy}
              className="w-full bg-emerald py-3 font-display text-xs font-bold uppercase tracking-[0.14em] text-white hover:bg-ocean transition-colors cursor-pointer"
            >
              {mBusy ? 'Saving & Sending...' : 'Save & Generate A4 Receipt'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
};

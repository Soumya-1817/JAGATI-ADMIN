import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Download,
  FileCheck2,
  Mail,
  Pencil,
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

type StatusTab = 'pending' | 'verified' | 'rejected' | 'all';
type CategoryFilter = 'all' | 'receipt' | 'direct' | 'anonymous';
type DashboardPanel = 'cards' | 'totals_breakdown' | 'emailed_register';

function getTodayIso(): string {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
}

function getDonationCategory(row: DonationRow): 'receipt' | 'direct' | 'anonymous' {
  if (row.is_anonymous) return 'anonymous';
  if (row.needs_receipt) return 'receipt';
  return 'direct';
}

function getCategoryLabel(row: DonationRow): string {
  if (row.is_anonymous) return 'Anonymous Gift (<= ₹2,000)';
  if (row.needs_receipt) {
    return row.donor_pan ? 'Official Receipt + 80G' : 'Official Receipt (Basic)';
  }
  return 'Direct (No Receipt)';
}

function formatSentDate(iso: string | null): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const DonationsDesk: React.FC = () => {
  const [rows, setRows] = useState<DonationRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [activePanel, setActivePanel] = useState<DashboardPanel>('cards');
  const [statusFilter, setStatusFilter] = useState<StatusTab>('pending');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [query, setQuery] = useState('');

  // Locked UTR editing state (edit only after clicking square Edit icon)
  const [editingUtrId, setEditingUtrId] = useState<string | null>(null);
  const [utrEditValue, setUtrEditValue] = useState<string>('');
  const [savingUtrId, setSavingUtrId] = useState<string | null>(null);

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

  const startUtrEdit = (item: DonationRow) => {
    setEditingUtrId(item.id);
    setUtrEditValue(item.utr_number);
  };

  const cancelUtrEdit = () => {
    setEditingUtrId(null);
    setUtrEditValue('');
  };

  const saveUtrEdit = async (item: DonationRow) => {
    const clean = utrEditValue.trim().toUpperCase();
    if (clean.length < 6) {
      setFeedback({ type: 'err', text: 'UTR / Transaction ID must be at least 6 characters.' });
      return;
    }
    setSavingUtrId(item.id);
    const { error } = await supabase
      .from('donations')
      .update({ utr_number: clean })
      .eq('id', item.id);
    setSavingUtrId(null);

    if (error) {
      setFeedback({ type: 'err', text: error.message });
      return;
    }
    setEditingUtrId(null);
    setFeedback({ type: 'ok', text: `Updated UTR to ${clean}.` });
    await loadDonations();
  };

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

      const activeUtr =
        editingUtrId === donation.id && utrEditValue.trim().length >= 6
          ? utrEditValue.trim().toUpperCase()
          : donation.utr_number;

      const { data, error } = await supabase.functions.invoke('send-donation-receipt', {
        headers: session?.access_token
          ? { Authorization: `Bearer ${session.access_token}` }
          : undefined,
        body: {
          donation_id: donation.id,
          action,
          utr_number: activeUtr,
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
        setEditingUtrId(null);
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

  // Aggregations
  const pendingCount = rows.filter((r) => r.status === 'pending').length;
  const verifiedRows = rows.filter((r) => r.status === 'verified');
  const totalVerifiedAmt = verifiedRows.reduce((s, r) => s + Number(r.amount || 0), 0);
  const emailedRows = rows.filter((r) => Boolean(r.receipt_sent_at));

  // Breakdown across the 3 main donation categories (verified only)
  const verifiedReceiptRows = verifiedRows.filter((r) => getDonationCategory(r) === 'receipt');
  const verified80gRows = verifiedReceiptRows.filter((r) => Boolean(r.donor_pan));
  const verifiedBasicRows = verifiedReceiptRows.filter((r) => !r.donor_pan);
  const verifiedDirectRows = verifiedRows.filter((r) => getDonationCategory(r) === 'direct');
  const verifiedAnonRows = verifiedRows.filter((r) => getDonationCategory(r) === 'anonymous');

  const sumAmt = (list: DonationRow[]) => list.reduce((s, r) => s + Number(r.amount || 0), 0);

  const filtered = rows.filter((r) => {
    if (statusFilter !== 'all' && r.status !== statusFilter) return false;
    if (categoryFilter !== 'all' && getDonationCategory(r) !== categoryFilter) return false;
    if (!query.trim()) return true;
    const q = query.trim().toLowerCase();
    return (
      (r.donor_name || '').toLowerCase().includes(q) ||
      (r.donor_email || '').toLowerCase().includes(q) ||
      r.utr_number.toLowerCase().includes(q) ||
      (r.receipt_number || '').toLowerCase().includes(q)
    );
  });

  const handleKpiClick = (target: 'pending' | 'verified' | 'totals' | 'emailed') => {
    if (target === 'pending') {
      setActivePanel('cards');
      setStatusFilter('pending');
    } else if (target === 'verified') {
      setActivePanel('cards');
      setStatusFilter('verified');
    } else if (target === 'totals') {
      setActivePanel((prev) => (prev === 'totals_breakdown' ? 'cards' : 'totals_breakdown'));
    } else {
      setActivePanel((prev) => (prev === 'emailed_register' ? 'cards' : 'emailed_register'));
    }
  };

  return (
    <div className="space-y-6">
      {/* Interactive KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => handleKpiClick('pending')}
          className={`text-left border bg-surface p-4 border-t-4 border-t-saffron transition-all cursor-pointer hover:border-saffron ${
            activePanel === 'cards' && statusFilter === 'pending'
              ? 'border-saffron ring-1 ring-saffron/40'
              : 'border-rule'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-ink-muted">
              PENDING BANK CHECK
            </span>
            <span className="font-mono text-[9px] uppercase text-saffron">VIEW →</span>
          </div>
          <div className="mt-1 font-condensed text-3xl font-bold text-saffron">
            {pendingCount}
          </div>
        </button>

        <button
          type="button"
          onClick={() => handleKpiClick('verified')}
          className={`text-left border bg-surface p-4 border-t-4 border-t-emerald transition-all cursor-pointer hover:border-emerald ${
            activePanel === 'cards' && statusFilter === 'verified'
              ? 'border-emerald ring-1 ring-emerald/40'
              : 'border-rule'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-ink-muted">
              VERIFIED PAYMENTS
            </span>
            <span className="font-mono text-[9px] uppercase text-emerald">VIEW →</span>
          </div>
          <div className="mt-1 font-condensed text-3xl font-bold text-emerald">
            {verifiedRows.length}
          </div>
        </button>

        <button
          type="button"
          onClick={() => handleKpiClick('totals')}
          className={`text-left border bg-surface p-4 border-t-4 border-t-ocean transition-all cursor-pointer hover:border-ocean ${
            activePanel === 'totals_breakdown'
              ? 'border-ocean ring-1 ring-ocean/50'
              : 'border-rule'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-ink-muted">
              VERIFIED TOTAL (INR)
            </span>
            <span className="font-mono text-[9px] uppercase text-ocean">
              {activePanel === 'totals_breakdown' ? 'ACTIVE' : 'BREAKDOWN →'}
            </span>
          </div>
          <div className="mt-1 font-condensed text-3xl font-bold text-ink">
            ₹{totalVerifiedAmt.toLocaleString('en-IN')}
          </div>
        </button>

        <button
          type="button"
          onClick={() => handleKpiClick('emailed')}
          className={`text-left border bg-surface p-4 border-t-4 border-t-ocean transition-all cursor-pointer hover:border-ocean ${
            activePanel === 'emailed_register'
              ? 'border-ocean ring-1 ring-ocean/50'
              : 'border-rule'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-ink-muted">
              A4 RECEIPTS EMAILED
            </span>
            <span className="font-mono text-[9px] uppercase text-ocean">
              {activePanel === 'emailed_register' ? 'ACTIVE' : 'LOG TABLE →'}
            </span>
          </div>
          <div className="mt-1 font-condensed text-3xl font-bold text-ocean">
            {emailedRows.length}
          </div>
        </button>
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

      {/* VIEW A: VERIFIED TOTAL BREAKDOWN PANEL */}
      {activePanel === 'totals_breakdown' && (
        <div className="border border-rule bg-surface p-6 space-y-6 border-t-4 border-t-ocean">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-rule pb-4">
            <div>
              <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-ocean font-semibold">
                VERIFIED REVENUE BREAKDOWN // 3 CATEGORIES
              </div>
              <h2 className="mt-1 font-display text-xl font-bold text-ink">
                Total Verified: ₹{totalVerifiedAmt.toLocaleString('en-IN')} ({verifiedRows.length} Contributions)
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setActivePanel('cards')}
              className="border border-rule bg-canvas px-3.5 py-2 font-mono text-[11px] uppercase text-ink hover:border-ocean cursor-pointer"
            >
              Back to Card View
            </button>
          </div>

          {/* 3 Category Totals Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="border border-rule bg-canvas p-4 space-y-2 border-l-4 border-l-ocean">
              <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-ocean font-semibold">
                1. OFFICIAL RECEIPT (80G & BASIC)
              </div>
              <div className="font-condensed text-3xl font-bold text-ink">
                ₹{sumAmt(verifiedReceiptRows).toLocaleString('en-IN')}
              </div>
              <div className="text-xs text-ink-muted space-y-0.5 pt-1 border-t border-rule">
                <div>
                  80G (With PAN):{' '}
                  <strong className="text-ink">
                    ₹{sumAmt(verified80gRows).toLocaleString('en-IN')}
                  </strong>{' '}
                  ({verified80gRows.length})
                </div>
                <div>
                  Basic Receipt:{' '}
                  <strong className="text-ink">
                    ₹{sumAmt(verifiedBasicRows).toLocaleString('en-IN')}
                  </strong>{' '}
                  ({verifiedBasicRows.length})
                </div>
              </div>
            </div>

            <div className="border border-rule bg-canvas p-4 space-y-2 border-l-4 border-l-emerald">
              <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-emerald font-semibold">
                2. DIRECT (NO RECEIPT)
              </div>
              <div className="font-condensed text-3xl font-bold text-ink">
                ₹{sumAmt(verifiedDirectRows).toLocaleString('en-IN')}
              </div>
              <div className="text-xs text-ink-muted pt-1 border-t border-rule">
                {verifiedDirectRows.length} verified direct contribution{verifiedDirectRows.length === 1 ? '' : 's'} (Name & Address recorded)
              </div>
            </div>

            <div className="border border-rule bg-canvas p-4 space-y-2 border-l-4 border-l-saffron">
              <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-saffron font-semibold">
                3. ANONYMOUS GIFT (≤ ₹2,000)
              </div>
              <div className="font-condensed text-3xl font-bold text-ink">
                ₹{sumAmt(verifiedAnonRows).toLocaleString('en-IN')}
              </div>
              <div className="text-xs text-ink-muted pt-1 border-t border-rule">
                {verifiedAnonRows.length} verified anonymous gift{verifiedAnonRows.length === 1 ? '' : 's'}
              </div>
            </div>
          </div>

          {/* Complete Tabular Ledger */}
          <div className="overflow-x-auto border border-rule">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-rule bg-canvas font-mono text-[10px] uppercase tracking-[0.12em] text-ink-muted">
                  <th className="p-3">Receipt No.</th>
                  <th className="p-3">Category</th>
                  <th className="p-3">Donor Name</th>
                  <th className="p-3">UTR / Txn ID</th>
                  <th className="p-3">Paid Date</th>
                  <th className="p-3 text-right">Amount</th>
                  <th className="p-3 text-right">PDF</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-rule">
                {verifiedRows.map((row) => (
                  <tr key={row.id} className="hover:bg-canvas/60">
                    <td className="p-3 font-mono font-bold text-ocean whitespace-nowrap">
                      {row.receipt_number || 'NO RECEIPT'}
                    </td>
                    <td className="p-3 whitespace-nowrap text-ink-muted">
                      {getCategoryLabel(row)}
                    </td>
                    <td className="p-3 font-medium text-ink">
                      {row.is_anonymous ? 'Anonymous Well-Wisher' : row.donor_name || 'Donor'}
                    </td>
                    <td className="p-3 font-mono text-ink whitespace-nowrap">
                      {row.utr_number}
                    </td>
                    <td className="p-3 font-mono text-ink-muted whitespace-nowrap">
                      {row.payment_date}
                    </td>
                    <td className="p-3 font-mono font-bold text-emerald text-right whitespace-nowrap">
                      ₹{Number(row.amount).toLocaleString('en-IN')}
                    </td>
                    <td className="p-3 text-right whitespace-nowrap">
                      {!row.is_anonymous && (
                        <button
                          type="button"
                          onClick={() => void downloadA4ReceiptPdf(row)}
                          className="inline-flex items-center gap-1 border border-rule px-2 py-1 font-mono text-[10px] uppercase text-ink hover:border-ocean cursor-pointer"
                        >
                          <Download className="h-3 w-3 text-saffron" />
                          <span>PDF</span>
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* VIEW B: A4 RECEIPTS EMAILED REGISTER */}
      {activePanel === 'emailed_register' && (
        <div className="border border-rule bg-surface p-6 space-y-5 border-t-4 border-t-emerald">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-rule pb-4">
            <div>
              <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-emerald font-semibold">
                OFFICIAL A4 RECEIPT DISPATCH REGISTER
              </div>
              <h2 className="mt-1 font-display text-xl font-bold text-ink">
                {emailedRows.length} A4 Receipt{emailedRows.length === 1 ? '' : 's'} Emailed via Resend
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setActivePanel('cards')}
              className="border border-rule bg-canvas px-3.5 py-2 font-mono text-[11px] uppercase text-ink hover:border-ocean cursor-pointer"
            >
              Back to Card View
            </button>
          </div>

          {emailedRows.length === 0 ? (
            <div className="p-8 text-center font-mono text-xs text-ink-muted">
              No A4 receipts have been emailed yet.
            </div>
          ) : (
            <div className="overflow-x-auto border border-rule">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-rule bg-canvas font-mono text-[10px] uppercase tracking-[0.12em] text-ink-muted">
                    <th className="p-3">Receipt Number</th>
                    <th className="p-3">Sent Date & Time</th>
                    <th className="p-3">Donor & Email</th>
                    <th className="p-3">Type</th>
                    <th className="p-3">UTR / Txn ID</th>
                    <th className="p-3 text-right">Amount</th>
                    <th className="p-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-rule">
                  {emailedRows.map((row) => (
                    <tr key={row.id} className="hover:bg-canvas/60">
                      <td className="p-3 whitespace-nowrap">
                        <span className="inline-block border border-ocean/40 bg-canvas px-2.5 py-1 font-mono font-bold text-ocean">
                          {row.receipt_number || '—'}
                        </span>
                      </td>
                      <td className="p-3 font-mono text-[11px] text-ink-muted whitespace-nowrap">
                        {formatSentDate(row.receipt_sent_at)}
                      </td>
                      <td className="p-3">
                        <div className="font-semibold text-ink">{row.donor_name || 'Donor'}</div>
                        <div className="font-mono text-[11px] text-ink-muted">{row.donor_email}</div>
                      </td>
                      <td className="p-3 whitespace-nowrap text-ink-muted">
                        {row.donor_pan ? `80G (${row.donor_pan})` : 'Basic Receipt'}
                      </td>
                      <td className="p-3 font-mono text-ink whitespace-nowrap">
                        {row.utr_number}
                      </td>
                      <td className="p-3 font-mono font-bold text-emerald text-right whitespace-nowrap">
                        ₹{Number(row.amount).toLocaleString('en-IN')}
                      </td>
                      <td className="p-3 text-right whitespace-nowrap space-x-2">
                        <button
                          type="button"
                          onClick={() => void downloadA4ReceiptPdf(row)}
                          className="inline-flex items-center gap-1 border border-rule px-2.5 py-1 font-mono text-[10px] uppercase text-ink hover:border-ocean cursor-pointer"
                        >
                          <Download className="h-3 w-3 text-saffron" />
                          <span>PDF</span>
                        </button>
                        <button
                          type="button"
                          disabled={busyId === row.id}
                          onClick={() => void runDonationAction(row, 'verify_and_send')}
                          className="inline-flex items-center gap-1 bg-emerald px-2.5 py-1 font-mono text-[10px] uppercase text-white hover:bg-ocean disabled:opacity-50 cursor-pointer"
                        >
                          <Send className="h-3 w-3" />
                          <span>{busyId === row.id ? '...' : 'Re-send'}</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* VIEW C: ORGANIZED DONATION CARDS */}
      {activePanel === 'cards' && (
        <>
          {/* Toolbar */}
          <div className="space-y-3 border border-rule bg-surface p-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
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
                    placeholder="Search Receipt No, UTR, Name..."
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

            {/* Category Filter Row */}
            <div className="pt-3 border-t border-rule flex flex-wrap items-center gap-2">
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted mr-1">
                CATEGORY:
              </span>
              {(
                [
                  { id: 'all', label: 'All Categories' },
                  { id: 'receipt', label: 'Official Receipt (80G / Basic)' },
                  { id: 'direct', label: 'Direct (No Receipt)' },
                  { id: 'anonymous', label: 'Anonymous (<= ₹2,000)' },
                ] as const
              ).map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategoryFilter(cat.id)}
                  className={`px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.1em] border transition-colors cursor-pointer ${
                    categoryFilter === cat.id
                      ? 'bg-emerald border-emerald text-white font-semibold'
                      : 'bg-canvas border-rule text-ink-muted hover:text-ink'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          {/* Donation Cards */}
          {loading ? (
            <div className="border border-rule bg-surface p-10 text-center font-mono text-xs text-ink-muted">
              Loading contributions from Supabase...
            </div>
          ) : filtered.length === 0 ? (
            <div className="border border-rule bg-surface p-10 text-center font-mono text-xs text-ink-muted">
              No contributions match this filter.
            </div>
          ) : (
            <div className="space-y-4">
              {filtered.map((item) => {
                const isBusy = busyId === item.id;
                const isEditingUtr = editingUtrId === item.id;
                const categoryAccent =
                  item.status === 'verified'
                    ? 'border-l-4 border-l-emerald'
                    : item.status === 'rejected'
                    ? 'border-l-4 border-l-red-700'
                    : 'border-l-4 border-l-saffron';

                return (
                  <div
                    key={item.id}
                    className={`border border-rule bg-surface p-5 sm:p-6 space-y-4 ${categoryAccent}`}
                  >
                    {/* Header Row */}
                    <div className="flex flex-wrap items-start justify-between gap-4 border-b border-rule pb-4">
                      <div className="space-y-1.5">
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
                          <span className="border border-rule bg-canvas px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.1em] text-ink">
                            {getCategoryLabel(item)}
                          </span>
                          {item.email_verified && (
                            <span className="font-mono text-[10px] uppercase text-emerald font-semibold">
                              ✓ OTP Verified
                            </span>
                          )}
                          {item.receipt_number && (
                            <span className="inline-flex items-center gap-1 border border-ocean/40 bg-canvas px-2.5 py-0.5 font-mono text-[10px] font-bold text-ocean">
                              <FileCheck2 className="h-3 w-3 text-saffron" />
                              RECEIPT: {item.receipt_number}
                            </span>
                          )}
                        </div>
                        <h3 className="font-display text-lg sm:text-xl font-bold text-ink">
                          {item.is_anonymous
                            ? 'Anonymous Well-Wisher'
                            : item.donor_name || 'Donor'}
                        </h3>
                        <div className="text-xs text-ink-muted">{item.impact_area}</div>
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

                    {/* Structured 4-Column Details Grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
                      {/* Locked UTR Field with Explicit Square Edit Icon Button */}
                      <div className="border border-rule bg-canvas p-3">
                        <div className="font-mono text-[10px] uppercase text-ink-muted mb-1.5">
                          UTR / TRANSACTION ID
                        </div>
                        {isEditingUtr ? (
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              autoFocus
                              value={utrEditValue}
                              onChange={(e) => setUtrEditValue(e.target.value.toUpperCase())}
                              className="min-w-0 flex-1 border border-ocean bg-surface px-2 py-1 font-mono text-xs font-bold uppercase text-ink focus:outline-none"
                            />
                            <button
                              type="button"
                              disabled={savingUtrId === item.id}
                              onClick={() => void saveUtrEdit(item)}
                              title="Save UTR"
                              className="h-7 w-7 shrink-0 inline-flex items-center justify-center bg-emerald text-white hover:bg-ocean cursor-pointer"
                            >
                              <Check className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={cancelUtrEdit}
                              title="Cancel edit"
                              className="h-7 w-7 shrink-0 inline-flex items-center justify-center border border-rule bg-surface text-ink-muted hover:text-ink cursor-pointer"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-xs font-bold text-ink break-all">
                              {item.utr_number}
                            </span>
                            <button
                              type="button"
                              onClick={() => startUtrEdit(item)}
                              title="Edit UTR / Transaction ID"
                              aria-label="Edit UTR / Transaction ID"
                              className="h-7 w-7 shrink-0 inline-flex items-center justify-center border border-rule bg-surface text-ink-muted hover:border-ocean hover:text-ocean transition-colors cursor-pointer"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </div>

                      <div className="border border-rule bg-canvas p-3">
                        <div className="font-mono text-[10px] uppercase text-ink-muted mb-1">
                          EMAIL & PHONE
                        </div>
                        <div className="text-ink font-medium break-all">
                          {item.donor_email || 'Not collected'}
                        </div>
                        {item.donor_phone && (
                          <div className="font-mono text-[11px] text-ink-muted mt-0.5">
                            {item.donor_phone}
                          </div>
                        )}
                      </div>

                      <div className="border border-rule bg-canvas p-3">
                        <div className="font-mono text-[10px] uppercase text-ink-muted mb-1">
                          ADDRESS {item.donor_pan ? '& PAN (80G)' : ''}
                        </div>
                        <div className="text-ink">
                          {item.donor_address || 'Anonymous — not collected'}
                        </div>
                        {item.donor_pan && (
                          <div className="font-mono font-bold text-ocean mt-0.5">
                            PAN: {item.donor_pan}
                          </div>
                        )}
                      </div>

                      <div className="border border-rule bg-canvas p-3">
                        <div className="font-mono text-[10px] uppercase text-ink-muted mb-1">
                          RECEIPT & EMAIL STATUS
                        </div>
                        {item.receipt_number ? (
                          <>
                            <div className="font-mono font-bold text-ocean">
                              {item.receipt_number}
                            </div>
                            <div className="text-[11px] text-ink-muted mt-0.5">
                              {item.receipt_sent_at
                                ? `Emailed: ${formatSentDate(item.receipt_sent_at)}`
                                : 'Receipt not emailed yet'}
                            </div>
                          </>
                        ) : (
                          <div className="text-ink-muted">
                            {item.needs_receipt ? 'Awaiting approval' : 'No receipt requested'}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Action Bar */}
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
        </>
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

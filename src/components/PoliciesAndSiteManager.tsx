import React, { useEffect, useState } from 'react';
import { Plus, Save, Trash2 } from 'lucide-react';
import { supabase, type LegalSection } from '../lib/supabase';

const DEFAULT_PRIVACY_SECTIONS: LegalSection[] = [
  {
    heading: 'Personal Information We Collect',
    body: 'When you visit the JAGATI Foundation website or submit a donation receipt request, we collect only the details you choose to provide (such as name, email, address, optional phone number, or PAN when claiming 80G).',
  },
  {
    heading: 'Why Do We Process Your Data?',
    body: 'We process minimal user data solely to verify donations, issue official appreciation and 80G receipts, respond to inquiries, and comply with Indian trust audit requirements.',
  },
  {
    heading: 'Confidentiality & Contact',
    body: 'Donor contact information is never sold, shared, or used for promotional marketing. Reach us at contact@jagatifoundation.org for any data queries.',
  },
];

const DEFAULT_TERMS_SECTIONS: LegalSection[] = [
  {
    heading: 'Intellectual Property & Usage',
    body: 'Unless otherwise stated, JAGATI Foundation owns the intellectual property rights for materials published on www.jagatifoundation.org.',
  },
  {
    heading: 'Donations & Verification Disclaimer',
    body: 'Online UPI contributions requesting receipts undergo manual bank reconciliation prior to generating and emailing official contribution receipts.',
  },
];

const DEFAULT_COOKIES_SECTIONS: LegalSection[] = [
  {
    heading: 'Essential Functional Storage Only (No Ad Tracking)',
    body: 'JAGATI Foundation does not use advertising pixels, behavioral profiling, retargeting trackers, or third-party marketing cookies. We store only minimal functional browser data strictly needed for website operation.',
  },
  {
    heading: 'Theme Preference & Donation Verification Continuity',
    body: 'We use local browser storage (jagati-theme) to remember your Light/Dark mode choice and strictly-necessary temporary session continuity during form submission and email OTP verification.',
  },
  {
    heading: 'Embedded Map Preview',
    body: 'The Contact & Footer Google Maps preview may set standard essential Google technical cookies when loading location map tiles.',
  },
];

function getDefaultSections(slug: 'privacy-policy' | 'terms-and-conditions' | 'cookies-policy'): LegalSection[] {
  if (slug === 'privacy-policy') return DEFAULT_PRIVACY_SECTIONS;
  if (slug === 'terms-and-conditions') return DEFAULT_TERMS_SECTIONS;
  return DEFAULT_COOKIES_SECTIONS;
}

function getDefaultTitle(slug: 'privacy-policy' | 'terms-and-conditions' | 'cookies-policy'): string {
  if (slug === 'privacy-policy') return 'Privacy Policy';
  if (slug === 'terms-and-conditions') return 'Terms and Conditions';
  return 'Cookies & Local Storage Policy';
}

export const PoliciesAndSiteManager: React.FC = () => {
  const [activeSlug, setActiveSlug] = useState<'privacy-policy' | 'terms-and-conditions' | 'cookies-policy'>('privacy-policy');
  const [title, setTitle] = useState('Privacy Policy');
  const [subtitle, setSubtitle] = useState('');
  const [effectiveDate, setEffectiveDate] = useState('2026-12-01');
  const [sections, setSections] = useState<LegalSection[]>(DEFAULT_PRIVACY_SECTIONS);
  const [savingDoc, setSavingDoc] = useState(false);

  // Contact info block
  const [contactEmail, setContactEmail] = useState('contact@jagatifoundation.org');
  const [contactPhone, setContactPhone] = useState('+91 7008756629');
  const [contactAddressRaw, setContactAddressRaw] = useState(
    'G/L-36, First Floor, Near Prabhujee E.M. School\nV.S.S. Nagar, Bhubaneswar - 751007\nOdisha, INDIA'
  );
  const [savingContact, setSavingContact] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void supabase
      .from('legal_documents')
      .select('*')
      .eq('slug', activeSlug)
      .maybeSingle()
      .then(({ data }) => {
        if (!active) return;
        if (data) {
          setTitle(data.title);
          setSubtitle(data.subtitle || '');
          setEffectiveDate(data.effective_date || '');
          setSections(
            Array.isArray(data.sections) && data.sections.length > 0
              ? (data.sections as LegalSection[])
              : getDefaultSections(activeSlug)
          );
        } else {
          setTitle(getDefaultTitle(activeSlug));
          setSubtitle('');
          setSections(getDefaultSections(activeSlug));
        }
      });
    return () => {
      active = false;
    };
  }, [activeSlug]);

  useEffect(() => {
    let active = true;
    void supabase
      .from('site_blocks')
      .select('content')
      .eq('key', 'contact_info')
      .maybeSingle()
      .then(({ data }) => {
        if (!active || !data?.content) return;
        const c = data.content as {
          email?: string;
          phone?: string;
          address?: string[];
        };
        if (c.email) setContactEmail(c.email);
        if (c.phone) setContactPhone(c.phone);
        if (Array.isArray(c.address) && c.address.length > 0) {
          setContactAddressRaw(c.address.join('\n'));
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const saveDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingDoc(true);
    setStatusMsg(null);
    const { error } = await supabase.from('legal_documents').upsert(
      {
        slug: activeSlug,
        title: title.trim(),
        subtitle: subtitle.trim() || null,
        effective_date: effectiveDate.trim() || null,
        sections: sections.filter((s) => s.heading.trim() || s.body.trim()),
        is_published: true,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'slug' }
    );
    setSavingDoc(false);
    setStatusMsg(
      error
        ? error.message
        : `Updated ${title} — live immediately on the public website!`
    );
  };

  const saveContactInfo = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingContact(true);
    setStatusMsg(null);
    const address = contactAddressRaw
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    const { error } = await supabase.from('site_blocks').upsert(
      {
        key: 'contact_info',
        label: 'Official Contact Details',
        content: {
          email: contactEmail.trim(),
          phone: contactPhone.trim(),
          address,
        },
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'key' }
    );
    setSavingContact(false);
    setStatusMsg(
      error ? error.message : 'Official contact details updated on the Contact page!'
    );
  };

  return (
    <div className="space-y-6">
      {statusMsg && (
        <div className="border border-emerald bg-surface p-4 text-sm font-medium text-emerald">
          {statusMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Legal Documents Editor */}
        <form
          onSubmit={saveDocument}
          className="lg:col-span-7 border border-rule bg-surface p-6 space-y-5 border-t-4 border-t-ocean"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule pb-4">
            <div>
              <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-ocean font-semibold">
                LEGAL POLICIES EDITOR
              </div>
              <h2 className="font-display text-lg font-bold text-ink">
                Privacy, Terms & Cookies Policies
              </h2>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setActiveSlug('privacy-policy')}
                className={`px-3 py-1.5 font-mono text-[11px] uppercase border cursor-pointer ${
                  activeSlug === 'privacy-policy'
                    ? 'bg-ocean border-ocean text-white'
                    : 'bg-canvas border-rule text-ink'
                }`}
              >
                Privacy Policy
              </button>
              <button
                type="button"
                onClick={() => setActiveSlug('terms-and-conditions')}
                className={`px-3 py-1.5 font-mono text-[11px] uppercase border cursor-pointer ${
                  activeSlug === 'terms-and-conditions'
                    ? 'bg-ocean border-ocean text-white'
                    : 'bg-canvas border-rule text-ink'
                }`}
              >
                Terms & Conditions
              </button>
              <button
                type="button"
                onClick={() => setActiveSlug('cookies-policy')}
                className={`px-3 py-1.5 font-mono text-[11px] uppercase border cursor-pointer ${
                  activeSlug === 'cookies-policy'
                    ? 'bg-ocean border-ocean text-white'
                    : 'bg-canvas border-rule text-ink'
                }`}
              >
                Cookies Policy
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-mono text-[10px] uppercase text-ink-muted mb-1">
                Document Title
              </label>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full border border-rule bg-canvas px-3 py-2 text-sm text-ink"
              />
            </div>
            <div>
              <label className="block font-mono text-[10px] uppercase text-ink-muted mb-1">
                Effective Date Label
              </label>
              <input
                value={effectiveDate}
                onChange={(e) => setEffectiveDate(e.target.value)}
                className="w-full border border-rule bg-canvas px-3 py-2 font-mono text-xs text-ink"
              />
            </div>
          </div>

          <div>
            <label className="block font-mono text-[10px] uppercase text-ink-muted mb-1">
              Intro Subtitle (Optional)
            </label>
            <input
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              placeholder="Brief opening summary..."
              className="w-full border border-rule bg-canvas px-3 py-2 text-xs text-ink"
            />
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] uppercase text-ink-muted">
                Policy Sections
              </span>
              <button
                type="button"
                onClick={() =>
                  setSections((prev) => [...prev, { heading: '', body: '' }])
                }
                className="inline-flex items-center gap-1 border border-rule px-2.5 py-1 font-mono text-[10px] uppercase text-ink hover:border-ocean cursor-pointer"
              >
                <Plus className="h-3 w-3" /> Add Section
              </button>
            </div>

            {sections.map((sec, idx) => (
              <div key={idx} className="border border-rule bg-canvas p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <input
                    value={sec.heading}
                    onChange={(e) =>
                      setSections((prev) =>
                        prev.map((s, i) =>
                          i === idx ? { ...s, heading: e.target.value } : s
                        )
                      )
                    }
                    placeholder="Section Heading"
                    className="flex-1 border border-rule bg-surface px-2.5 py-1.5 text-xs font-bold text-ink"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setSections((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="text-red-500 cursor-pointer p-1"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <textarea
                  rows={3}
                  value={sec.body}
                  onChange={(e) =>
                    setSections((prev) =>
                      prev.map((s, i) =>
                        i === idx ? { ...s, body: e.target.value } : s
                      )
                    )
                  }
                  placeholder="Section body text..."
                  className="w-full border border-rule bg-surface px-2.5 py-1.5 text-xs text-ink"
                />
              </div>
            ))}
          </div>

          <button
            type="submit"
            disabled={savingDoc}
            className="inline-flex items-center gap-2 bg-emerald px-5 py-3 font-display text-xs font-bold uppercase tracking-[0.14em] text-white hover:bg-ocean cursor-pointer"
          >
            <Save className="h-4 w-4" />
            <span>{savingDoc ? 'Saving...' : 'Save Policy to Live Site'}</span>
          </button>
        </form>

        {/* Contact Details Override */}
        <form
          onSubmit={saveContactInfo}
          className="lg:col-span-5 border border-rule bg-surface p-6 space-y-4 border-t-4 border-t-saffron"
        >
          <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-saffron font-semibold">
            OFFICIAL CONTACT DETAILS
          </div>
          <h2 className="font-display text-lg font-bold text-ink">
            Public Website Contact Info
          </h2>

          <div>
            <label className="block font-mono text-[10px] uppercase text-ink-muted mb-1">
              Official Email
            </label>
            <input
              type="email"
              required
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
              className="w-full border border-rule bg-canvas px-3 py-2 text-xs text-ink"
            />
          </div>

          <div>
            <label className="block font-mono text-[10px] uppercase text-ink-muted mb-1">
              Helpline / Phone
            </label>
            <input
              required
              value={contactPhone}
              onChange={(e) => setContactPhone(e.target.value)}
              className="w-full border border-rule bg-canvas px-3 py-2 text-xs text-ink"
            />
          </div>

          <div>
            <label className="block font-mono text-[10px] uppercase text-ink-muted mb-1">
              Registered Office Address (One line per row)
            </label>
            <textarea
              rows={3}
              required
              value={contactAddressRaw}
              onChange={(e) => setContactAddressRaw(e.target.value)}
              className="w-full border border-rule bg-canvas px-3 py-2 text-xs text-ink"
            />
          </div>

          <button
            type="submit"
            disabled={savingContact}
            className="w-full inline-flex items-center justify-center gap-2 bg-ocean py-3 font-display text-xs font-bold uppercase tracking-[0.14em] text-white hover:bg-emerald cursor-pointer"
          >
            <Save className="h-4 w-4" />
            <span>{savingContact ? 'Updating...' : 'Update Contact Details'}</span>
          </button>
        </form>
      </div>
    </div>
  );
};

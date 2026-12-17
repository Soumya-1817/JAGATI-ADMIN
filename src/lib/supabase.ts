import { createClient } from '@supabase/supabase-js';

export const SUPABASE_URL =
  import.meta.env.VITE_SUPABASE_URL ||
  'https://hyexoarrpsrdhcvreufu.supabase.co';

export const SUPABASE_PUBLISHABLE_KEY =
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  'sb_publishable_6k9JV1hjWIsyi0PNYDit_A_1jPdtB1D';

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

export async function extractEdgeError(
  error: unknown,
  data: { error?: string } | null | undefined,
  fallback: string
): Promise<string> {
  if (data?.error) return data.error;
  if (error && typeof error === 'object') {
    const ctx = (error as { context?: Response }).context;
    if (ctx && typeof ctx.json === 'function') {
      try {
        const body = (await ctx.json()) as { error?: string; message?: string };
        if (body?.error) return body.error;
        if (body?.message) return body.message;
      } catch {
        // Ignore response parse errors.
      }
    }
    const msg = (error as { message?: string }).message;
    if (msg && msg !== 'Edge Function returned a non-2xx status code') {
      return msg;
    }
  }
  return fallback;
}

export interface DonationRow {
  id: string;
  created_at: string;
  is_anonymous: boolean;
  donor_name: string | null;
  donor_email: string | null;
  email_verified: boolean;
  donor_address: string | null;
  donor_phone: string | null;
  amount: number;
  impact_area: string;
  needs_receipt: boolean;
  donor_pan: string | null;
  utr_number: string;
  payment_date: string;
  status: 'pending' | 'verified' | 'rejected';
  receipt_number: string | null;
  verified_at: string | null;
  receipt_sent_at: string | null;
  admin_notes: string | null;
}

export interface NewsArticleRow {
  id: string;
  title: string;
  category: string;
  published_date: string;
  summary: string;
  content: string | null;
  image_url: string | null;
  external_link: string | null;
  is_published: boolean;
  created_at: string;
}

export interface CustomProgrammeRow {
  id: string;
  code: string;
  title: string;
  goal_label: string | null;
  summary: string;
  components: string[];
  image_url: string | null;
  is_published: boolean;
  created_at: string;
}

export interface GalleryPhotoRow {
  id: string;
  caption: string;
  location: string | null;
  category: string | null;
  image_url: string;
  is_published: boolean;
  created_at: string;
}

export interface LegalSection {
  heading: string;
  body: string;
}

export interface LegalDocRow {
  id?: string;
  slug: string;
  title: string;
  subtitle: string | null;
  effective_date: string | null;
  sections: LegalSection[];
  is_published: boolean;
  updated_at?: string;
}

export async function uploadMediaFile(
  folder: 'news' | 'programmes' | 'gallery',
  file: File
): Promise<string> {
  const safeExt = (file.name.split('.').pop() || 'jpg').replace(/[^a-zA-Z0-9]/g, '');
  const path = `${folder}/${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${safeExt}`;

  const { error: uploadError } = await supabase.storage
    .from('jagati-media')
    .upload(path, file, { upsert: false, contentType: file.type });

  if (uploadError) {
    throw new Error(uploadError.message);
  }

  const { data } = supabase.storage.from('jagati-media').getPublicUrl(path);
  return data.publicUrl;
}

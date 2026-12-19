import React, { useCallback, useEffect, useState } from 'react';
import { ImagePlus, Plus, Trash2 } from 'lucide-react';
import { supabase, uploadMediaFile, type NewsArticleRow } from '../lib/supabase';

export const NewsManager: React.FC = () => {
  const [items, setItems] = useState<NewsArticleRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Field Update');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [summary, setSummary] = useState('');
  const [content, setContent] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from('news_articles')
      .select('*')
      .order('published_date', { ascending: false });
    if (data) setItems(data as NewsArticleRow[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleImagePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setMsg(null);
    try {
      const url = await uploadMediaFile('news', file);
      setImageUrl(url);
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Image upload failed');
    } finally {
      setUploading(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    const { error } = await supabase.from('news_articles').insert({
      title: title.trim(),
      category: category.trim() || 'Field Update',
      published_date: date,
      summary: summary.trim(),
      content: content.trim() || summary.trim(),
      image_url: imageUrl.trim() || null,
      is_published: true,
    });
    setSaving(false);
    if (error) {
      setMsg(error.message);
      return;
    }
    setTitle('');
    setSummary('');
    setContent('');
    setImageUrl('');
    setMsg('Update published — appears first on Home & News & Updates!');
    await load();
  };

  const togglePublish = async (item: NewsArticleRow) => {
    await supabase
      .from('news_articles')
      .update({ is_published: !item.is_published })
      .eq('id', item.id);
    await load();
  };

  const remove = async (id: string) => {
    await supabase.from('news_articles').delete().eq('id', id);
    await load();
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <form
        onSubmit={handleCreate}
        className="lg:col-span-5 border border-rule bg-surface p-6 space-y-4 border-t-4 border-t-emerald"
      >
        <div className="font-mono text-[11px] uppercase tracking-[0.16em] text-saffron font-semibold">
          PUBLISH NEWS &amp; UPDATE
        </div>

        <div>
          <label className="block font-mono text-[10px] uppercase text-ink-muted mb-1">
            Headline *
          </label>
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Women SHG Seed Bank Launched in Koraput"
            className="w-full border border-rule bg-canvas px-3 py-2 text-sm text-ink"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block font-mono text-[10px] uppercase text-ink-muted mb-1">
              Category
            </label>
            <input
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full border border-rule bg-canvas px-3 py-2 text-xs text-ink"
            />
          </div>
          <div>
            <label className="block font-mono text-[10px] uppercase text-ink-muted mb-1">
              Date
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full border border-rule bg-canvas px-3 py-2 font-mono text-xs text-ink"
            />
          </div>
        </div>

        <div>
          <label className="block font-mono text-[10px] uppercase text-ink-muted mb-1">
            Short Summary *
          </label>
          <textarea
            rows={2}
            required
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="2-3 sentence overview shown on cards..."
            className="w-full border border-rule bg-canvas px-3 py-2 text-xs text-ink"
          />
        </div>

        <div>
          <label className="block font-mono text-[10px] uppercase text-ink-muted mb-1">
            Full Story (Optional)
          </label>
          <textarea
            rows={4}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Separate paragraphs with a blank line..."
            className="w-full border border-rule bg-canvas px-3 py-2 text-xs text-ink"
          />
        </div>

        <div className="space-y-2">
          <label className="block font-mono text-[10px] uppercase text-ink-muted">
            Cover Photo
          </label>
          <label className="flex items-center justify-center gap-2 border border-dashed border-rule bg-canvas p-3 text-xs text-ink cursor-pointer hover:border-ocean">
            <ImagePlus className="h-4 w-4 text-saffron" />
            <span>{uploading ? 'Uploading photo...' : 'Upload Photo from Device'}</span>
            <input type="file" accept="image/*" onChange={handleImagePick} className="hidden" />
          </label>
          {imageUrl && (
            <img src={imageUrl} alt="Preview" className="h-32 w-full object-cover border border-rule" />
          )}
        </div>

        {msg && <div className="font-mono text-xs text-emerald">{msg}</div>}

        <button
          type="submit"
          disabled={saving || uploading}
          className="w-full inline-flex items-center justify-center gap-2 bg-ocean py-3 font-display text-xs font-bold uppercase tracking-[0.14em] text-white hover:bg-emerald transition-colors cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>{saving ? 'Publishing...' : 'Publish Article'}</span>
        </button>
      </form>

      <div className="lg:col-span-7 space-y-4">
        <div className="font-mono text-xs uppercase tracking-[0.16em] text-ink-muted">
          PUBLISHED & DRAFT ARTICLES ({items.length})
        </div>
        {loading ? (
          <div className="border border-rule bg-surface p-8 text-center font-mono text-xs text-ink-muted">
            Loading articles...
          </div>
        ) : items.length === 0 ? (
          <div className="border border-rule bg-surface p-8 text-center font-mono text-xs text-ink-muted">
            No CMS news articles added yet. Existing static stories stay live on the site!
          </div>
        ) : (
          items.map((item) => (
            <div key={item.id} className="border border-rule bg-surface p-4 flex gap-4 items-start">
              {item.image_url && (
                <img
                  src={item.image_url}
                  alt={item.title}
                  className="h-20 w-24 object-cover border border-rule shrink-0"
                />
              )}
              <div className="flex-1 min-w-0 space-y-1">
                <div className="font-mono text-[10px] uppercase text-saffron">
                  {item.category} // {item.published_date}
                </div>
                <div className="font-display text-base font-bold text-ink">{item.title}</div>
                <p className="text-xs text-ink-muted line-clamp-2">{item.summary}</p>
                <div className="pt-2 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => void togglePublish(item)}
                    className="border border-rule px-2.5 py-1 font-mono text-[10px] uppercase text-ink hover:border-ocean cursor-pointer"
                  >
                    {item.is_published ? 'Live (Click to Hide)' : 'Hidden (Click to Publish)'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void remove(item.id)}
                    className="inline-flex items-center gap-1 text-red-500 font-mono text-[10px] uppercase cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Delete
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

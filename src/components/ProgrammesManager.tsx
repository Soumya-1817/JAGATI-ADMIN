import React, { useCallback, useEffect, useState } from 'react';
import { ImagePlus, Plus, Trash2 } from 'lucide-react';
import { supabase, uploadMediaFile, type CustomProgrammeRow } from '../lib/supabase';

export const ProgrammesManager: React.FC = () => {
  const [items, setItems] = useState<CustomProgrammeRow[]>([]);
  const [code, setCode] = useState('J-SPECIAL');
  const [title, setTitle] = useState('');
  const [goalLabel, setGoalLabel] = useState('');
  const [summary, setSummary] = useState('');
  const [componentsRaw, setComponentsRaw] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const { data } = await supabase
      .from('custom_programmes')
      .select('*')
      .order('created_at', { ascending: false });
    if (data) setItems(data as CustomProgrammeRow[]);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleImagePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadMediaFile('programmes', file);
      setImageUrl(url);
    } finally {
      setUploading(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const components = componentsRaw
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    const { error } = await supabase.from('custom_programmes').insert({
      code: code.trim().toUpperCase(),
      title: title.trim(),
      goal_label: goalLabel.trim() || null,
      summary: summary.trim(),
      components,
      image_url: imageUrl.trim() || null,
      is_published: true,
    });
    setSaving(false);
    if (!error) {
      setTitle('');
      setGoalLabel('');
      setSummary('');
      setComponentsRaw('');
      setImageUrl('');
      await load();
    }
  };

  const remove = async (id: string) => {
    await supabase.from('custom_programmes').delete().eq('id', id);
    await load();
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <form
        onSubmit={handleCreate}
        className="lg:col-span-5 border border-rule bg-surface p-6 space-y-4 border-t-4 border-t-ocean"
      >
        <div className="font-mono text-[11px] uppercase tracking-[0.16em] text-ocean font-semibold">
          ADD PROGRAMME BEYOND CORE 07
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="block font-mono text-[10px] uppercase text-ink-muted mb-1">
              Code *
            </label>
            <input
              required
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className="w-full border border-rule bg-canvas px-3 py-2 font-mono text-xs uppercase text-ink"
            />
          </div>
          <div className="col-span-2">
            <label className="block font-mono text-[10px] uppercase text-ink-muted mb-1">
              Programme Title *
            </label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Millet Entrepreneurship Mission"
              className="w-full border border-rule bg-canvas px-3 py-2 text-xs text-ink"
            />
          </div>
        </div>

        <div>
          <label className="block font-mono text-[10px] uppercase text-ink-muted mb-1">
            Strategic Goal Label
          </label>
          <input
            value={goalLabel}
            onChange={(e) => setGoalLabel(e.target.value)}
            placeholder="e.g. Tribal Nutrition & Youth Jobs"
            className="w-full border border-rule bg-canvas px-3 py-2 text-xs text-ink"
          />
        </div>

        <div>
          <label className="block font-mono text-[10px] uppercase text-ink-muted mb-1">
            Overview Summary *
          </label>
          <textarea
            rows={3}
            required
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            className="w-full border border-rule bg-canvas px-3 py-2 text-xs text-ink"
          />
        </div>

        <div>
          <label className="block font-mono text-[10px] uppercase text-ink-muted mb-1">
            Key Components (One per line)
          </label>
          <textarea
            rows={3}
            value={componentsRaw}
            onChange={(e) => setComponentsRaw(e.target.value)}
            placeholder={'Seed distribution\nSHG processing hub\nMarket linkage'}
            className="w-full border border-rule bg-canvas px-3 py-2 text-xs text-ink"
          />
        </div>

        <label className="flex items-center justify-center gap-2 border border-dashed border-rule bg-canvas p-3 text-xs text-ink cursor-pointer hover:border-ocean">
          <ImagePlus className="h-4 w-4 text-saffron" />
          <span>{uploading ? 'Uploading...' : 'Upload Programme Photo'}</span>
          <input type="file" accept="image/*" onChange={handleImagePick} className="hidden" />
        </label>
        {imageUrl && (
          <img src={imageUrl} alt="Preview" className="h-28 w-full object-cover border border-rule" />
        )}

        <button
          type="submit"
          disabled={saving || uploading}
          className="w-full inline-flex items-center justify-center gap-2 bg-ocean py-3 font-display text-xs font-bold uppercase tracking-[0.14em] text-white hover:bg-emerald cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>{saving ? 'Adding...' : 'Add Programme to Website'}</span>
        </button>
      </form>

      <div className="lg:col-span-7 space-y-4">
        <div className="font-mono text-xs uppercase tracking-[0.16em] text-ink-muted">
          ADDITIONAL PROGRAMMES ({items.length})
        </div>
        {items.length === 0 ? (
          <div className="border border-rule bg-surface p-8 text-center font-mono text-xs text-ink-muted">
            No extra programmes added yet. Your 7 flagship programmes remain active on the public site.
          </div>
        ) : (
          items.map((p) => (
            <div key={p.id} className="border border-rule bg-surface p-5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="bg-obsidian px-2.5 py-0.5 font-mono text-[10px] font-bold text-saffron">
                  {p.code}
                </span>
                <button
                  type="button"
                  onClick={() => void remove(p.id)}
                  className="inline-flex items-center gap-1 text-red-500 font-mono text-[10px] uppercase cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Remove
                </button>
              </div>
              <h3 className="font-display text-lg font-bold text-ink">{p.title}</h3>
              <p className="text-xs text-ink-muted">{p.summary}</p>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

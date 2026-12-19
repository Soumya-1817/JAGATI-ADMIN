import React, { useCallback, useEffect, useState } from 'react';
import { Film, ImagePlus, Trash2 } from 'lucide-react';
import { supabase, uploadMediaFile, type GalleryPhotoRow } from '../lib/supabase';

export const GalleryManager: React.FC = () => {
  const [items, setItems] = useState<GalleryPhotoRow[]>([]);
  const [mediaKind, setMediaKind] = useState<'Photo' | 'Video'>('Photo');
  const [caption, setCaption] = useState('');
  const [location, setLocation] = useState('');
  const [mediaUrl, setMediaUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data } = await supabase
      .from('gallery_photos')
      .select('*')
      .order('created_at', { ascending: false });
    if (data) setItems(data as GalleryPhotoRow[]);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setErrorMsg(null);
    try {
      const url = await uploadMediaFile('gallery', file);
      setMediaUrl(url);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mediaUrl.trim()) return;
    setErrorMsg(null);
    const { error } = await supabase.from('gallery_photos').insert({
      caption: caption.trim(),
      location: location.trim() || null,
      category: mediaKind,
      image_url: mediaUrl.trim(),
      is_published: true,
    });
    if (error) {
      setErrorMsg(error.message);
      return;
    }
    setCaption('');
    setLocation('');
    setMediaUrl('');
    await load();
  };

  const remove = async (id: string) => {
    await supabase.from('gallery_photos').delete().eq('id', id);
    await load();
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleAdd}
        className="border border-rule bg-surface p-6 space-y-4 border-t-4 border-t-saffron"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule pb-3">
          <div className="font-mono text-[11px] uppercase tracking-[0.16em] text-saffron font-semibold">
            ADD GALLERY ITEM (PHOTOS OR VIDEOS)
          </div>
          <div className="inline-flex border border-rule">
            <button
              type="button"
              onClick={() => {
                setMediaKind('Photo');
                setMediaUrl('');
              }}
              className={`px-3.5 py-1.5 font-mono text-[11px] uppercase cursor-pointer ${
                mediaKind === 'Photo'
                  ? 'bg-emerald text-white font-semibold'
                  : 'bg-canvas text-ink-muted hover:text-ink'
              }`}
            >
              Photo
            </button>
            <button
              type="button"
              onClick={() => {
                setMediaKind('Video');
                setMediaUrl('');
              }}
              className={`px-3.5 py-1.5 font-mono text-[11px] uppercase cursor-pointer ${
                mediaKind === 'Video'
                  ? 'bg-ocean text-white font-semibold'
                  : 'bg-canvas text-ink-muted hover:text-ink'
              }`}
            >
              Video (YouTube / MP4)
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
          <div>
            <label className="block font-mono text-[10px] uppercase text-ink-muted mb-1">
              {mediaKind === 'Photo' ? 'Photo File *' : 'YouTube / MP4 Link (or Upload MP4) *'}
            </label>
            {mediaKind === 'Photo' ? (
              <label className="flex items-center justify-center gap-2 border border-dashed border-rule bg-canvas px-3 py-2 text-xs text-ink cursor-pointer hover:border-ocean">
                <ImagePlus className="h-4 w-4 text-saffron" />
                <span>{uploading ? 'Uploading...' : mediaUrl ? 'Photo Ready ✓' : 'Choose Image'}</span>
                <input type="file" accept="image/*" onChange={handleUpload} className="hidden" />
              </label>
            ) : (
              <div className="space-y-1.5">
                <input
                  type="url"
                  required
                  value={mediaUrl}
                  onChange={(e) => setMediaUrl(e.target.value)}
                  placeholder="https://youtube.com/watch?v=... or .mp4"
                  className="w-full border border-rule bg-canvas px-3 py-2 text-xs text-ink"
                />
              </div>
            )}
          </div>
          <div>
            <label className="block font-mono text-[10px] uppercase text-ink-muted mb-1">
              Title / Caption *
            </label>
            <input
              required
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Community seed workshop"
              className="w-full border border-rule bg-canvas px-3 py-2 text-xs text-ink"
            />
          </div>
          <div>
            <label className="block font-mono text-[10px] uppercase text-ink-muted mb-1">
              Location / District
            </label>
            <input
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Koraput, Odisha"
              className="w-full border border-rule bg-canvas px-3 py-2 text-xs text-ink"
            />
          </div>
          <button
            type="submit"
            disabled={!mediaUrl.trim() || uploading}
            className="bg-emerald py-2.5 px-4 font-display text-xs font-bold uppercase tracking-[0.12em] text-white hover:bg-ocean disabled:opacity-50 cursor-pointer"
          >
            Add {mediaKind} to Gallery
          </button>
        </div>

        {errorMsg && <div className="font-mono text-xs text-saffron">{errorMsg}</div>}
      </form>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {items.map((item) => {
          const isVideo = (item.category || '').toLowerCase() === 'video';
          return (
            <div key={item.id} className="border border-rule bg-surface overflow-hidden">
              {isVideo ? (
                <div className="h-48 w-full bg-canvas border-b border-rule flex flex-col items-center justify-center p-4 text-center gap-2">
                  <Film className="h-8 w-8 text-ocean" />
                  <span className="font-mono text-[10px] uppercase text-ocean font-semibold">
                    VIDEO LINK
                  </span>
                  <span className="font-mono text-[10px] text-ink-muted break-all line-clamp-2">
                    {item.image_url}
                  </span>
                </div>
              ) : (
                <img
                  src={item.image_url}
                  alt={item.caption}
                  className="h-48 w-full object-cover border-b border-rule"
                />
              )}
              <div className="p-4 flex items-start justify-between gap-3">
                <div>
                  <div className="font-mono text-[10px] uppercase text-saffron">
                    {isVideo ? 'VIDEO' : 'PHOTO'} {item.location ? `// ${item.location}` : ''}
                  </div>
                  <div className="text-xs font-medium text-ink mt-0.5">{item.caption}</div>
                </div>
                <button
                  type="button"
                  onClick={() => void remove(item.id)}
                  className="text-red-500 hover:text-red-600 cursor-pointer shrink-0"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

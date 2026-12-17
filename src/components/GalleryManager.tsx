import React, { useCallback, useEffect, useState } from 'react';
import { ImagePlus, Trash2 } from 'lucide-react';
import { supabase, uploadMediaFile, type GalleryPhotoRow } from '../lib/supabase';

export const GalleryManager: React.FC = () => {
  const [photos, setPhotos] = useState<GalleryPhotoRow[]>([]);
  const [caption, setCaption] = useState('');
  const [location, setLocation] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [uploading, setUploading] = useState(false);

  const load = useCallback(async () => {
    const { data } = await supabase
      .from('gallery_photos')
      .select('*')
      .order('created_at', { ascending: false });
    if (data) setPhotos(data as GalleryPhotoRow[]);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadMediaFile('gallery', file);
      setImageUrl(url);
    } finally {
      setUploading(false);
    }
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!imageUrl) return;
    const { error } = await supabase.from('gallery_photos').insert({
      caption: caption.trim(),
      location: location.trim() || null,
      image_url: imageUrl,
      is_published: true,
    });
    if (!error) {
      setCaption('');
      setLocation('');
      setImageUrl('');
      await load();
    }
  };

  const remove = async (id: string) => {
    await supabase.from('gallery_photos').delete().eq('id', id);
    await load();
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleAdd}
        className="border border-rule bg-surface p-6 grid grid-cols-1 md:grid-cols-4 gap-4 items-end border-t-4 border-t-saffron"
      >
        <div>
          <label className="block font-mono text-[10px] uppercase text-ink-muted mb-1">
            Photo File *
          </label>
          <label className="flex items-center justify-center gap-2 border border-dashed border-rule bg-canvas px-3 py-2 text-xs text-ink cursor-pointer hover:border-ocean">
            <ImagePlus className="h-4 w-4 text-saffron" />
            <span>{uploading ? 'Uploading...' : imageUrl ? 'Photo Ready ✓' : 'Choose Image'}</span>
            <input type="file" accept="image/*" onChange={handleUpload} className="hidden" />
          </label>
        </div>
        <div>
          <label className="block font-mono text-[10px] uppercase text-ink-muted mb-1">
            Caption *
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
            Location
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
          disabled={!imageUrl || uploading}
          className="bg-emerald py-2.5 px-4 font-display text-xs font-bold uppercase tracking-[0.12em] text-white hover:bg-ocean disabled:opacity-50 cursor-pointer"
        >
          Add to Gallery
        </button>
      </form>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {photos.map((photo) => (
          <div key={photo.id} className="border border-rule bg-surface overflow-hidden">
            <img
              src={photo.image_url}
              alt={photo.caption}
              className="h-48 w-full object-cover border-b border-rule"
            />
            <div className="p-4 flex items-start justify-between gap-3">
              <div>
                {photo.location && (
                  <div className="font-mono text-[10px] uppercase text-saffron">
                    {photo.location}
                  </div>
                )}
                <div className="text-xs font-medium text-ink">{photo.caption}</div>
              </div>
              <button
                type="button"
                onClick={() => void remove(photo.id)}
                className="text-red-500 hover:text-red-600 cursor-pointer shrink-0"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

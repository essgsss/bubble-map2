/* Maps in Supabase.
 *
 *   public.maps     one row per map (title, data jsonb, small preview for the home page).
 *                   Row Level Security: only the owner can read or change a row.
 *   map-assets      private storage bucket: photos and reference images at <user id>/<image id>.
 *                   Reference images (data URLs) are stored as image files and turned back
 *                   into data URLs when loaded.
 */
import { supabase, explain, BUCKET_MAP } from './supabase';
import { requireUserId } from './auth';
import { dataUrlToBlob, blobToDataUrl } from './projectZip';

/** A tiny drawing of the map for the home page: circles [x, y, r, colour] and links [from, to] by index. */
export type MapPreview = { n: [number, number, number, string][]; e: [number, number][] };
export interface MapMeta { id: string; title: string; createdAt: number; updatedAt: number; nodeCount: number; preview: MapPreview }

export const newMapId = () => 'm' + Array.from(crypto.getRandomValues(new Uint8Array(8)), b => b.toString(16).padStart(2, '0')).join('');

const toMeta = (r: any): MapMeta => ({
  id: r.id, title: r.title, createdAt: Date.parse(r.created_at), updatedAt: Date.parse(r.updated_at),
  nodeCount: r.node_count ?? 0, preview: r.preview || { n: [], e: [] },
});

export async function listMaps(): Promise<MapMeta[]> {
  await requireUserId();
  const { data, error } = await supabase().from('maps').select('id,title,created_at,updated_at,node_count,preview').order('updated_at', { ascending: false });
  if (error) throw explain(error, 'Loading your maps');
  return (data || []).map(toMeta);
}

export async function loadMap(id: string): Promise<{ meta: MapMeta; data: any } | null> {
  await requireUserId();
  const { data, error } = await supabase().from('maps').select('id,title,created_at,updated_at,node_count,preview,data').eq('id', id).maybeSingle();
  if (error) throw explain(error, 'Opening the map');
  return data ? { meta: toMeta(data), data: (data as any).data } : null;
}

export async function saveMap(meta: MapMeta, map: unknown): Promise<void> {
  const uid = await requireUserId();
  const { error } = await supabase().from('maps').upsert({
    id: meta.id, owner_id: uid, title: meta.title.slice(0, 200), data: map, preview: meta.preview, node_count: meta.nodeCount,
    created_at: new Date(meta.createdAt).toISOString(), updated_at: new Date(meta.updatedAt).toISOString(),
  });
  if (error) throw explain(error, 'Saving the map');
}

export async function renameMap(id: string, title: string): Promise<void> {
  const m = await loadMap(id); if (!m) return;
  const data = { ...m.data, title };
  const { error } = await supabase().from('maps').update({ title: title.slice(0, 200), data, updated_at: new Date().toISOString() }).eq('id', id);
  if (error) throw explain(error, 'Renaming the map');
}

/** Deletes the map. Its share link row goes with it (on delete cascade). */
export async function deleteMap(id: string): Promise<void> {
  await requireUserId();
  const { error } = await supabase().from('maps').delete().eq('id', id);
  if (error) throw explain(error, 'Deleting the map');
}

export async function putAsset(id: string, v: Blob | string): Promise<void> {
  const uid = await requireUserId();
  const blob = typeof v === 'string' ? dataUrlToBlob(v) : v;
  if (!blob) return;
  const { error } = await supabase().storage.from(BUCKET_MAP).upload(`${uid}/${id}`, blob, { upsert: true, contentType: blob.type || 'application/octet-stream' });
  if (error) throw explain(error, 'Uploading a photo');
}

export async function getAsset(id: string, kind: 'photo' | 'ref'): Promise<Blob | string | null> {
  const uid = await requireUserId();
  const { data, error } = await supabase().storage.from(BUCKET_MAP).download(`${uid}/${id}`);
  if (error || !data) return null;
  return kind === 'ref' ? await blobToDataUrl(data) : data;
}

import { requireAuth, json } from './_auth.js';
import { store } from './_blobs.js';
import { trackProblem } from '../../src/lib/publishing-tracks.js';

const key = 'publishing-tracks:v1';

export default async function (req) {
  const denied = requireAuth(req);
  if (denied) return denied;
  if (!['GET', 'PUT'].includes(req.method)) return json({error: 'Method not allowed'}, 405);

  try {
    const tracks = store('vault');
    const current = await tracks.getWithMetadata(key, {type: 'json'});
    const items = current?.data ?? [];
    const revision = current?.etag ?? null;
    if (!Array.isArray(items)) return json({error: 'Stored publishing tracks are invalid.'}, 500);
    if (req.method === 'GET') return json({items, revision});

    const body = await req.json().catch(() => null);
    if (!body) return json({error: 'Invalid publishing record.'}, 400);
    if (body.revision !== revision) return json({error: 'The desk changed. Reload the latest records before saving.'}, 409);
    if (JSON.stringify(body.item ?? null).length > 150000) return json({error: 'This publishing record is too large.'}, 413);
    const problem = trackProblem(body.item);
    if (problem) return json({error: problem}, 400);
    const existing = items.find(item => item.id === body.item.id);
    if (existing && (existing.slug !== body.item.slug || existing.track !== body.item.track)) return json({error: 'The track and slug stay fixed after the first save.'}, 409);
    if (items.some(item => item.id !== body.item.id && item.track === body.item.track && item.slug === body.item.slug)) return json({error: 'This slug already has a publishing record. Open that record.'}, 409);

    const next = [body.item, ...items.filter(item => item.id !== body.item.id)];
    const saved = await tracks.setJSON(key, next, revision ? {onlyIfMatch: revision} : {onlyIfNew: true});
    if (!saved.modified) return json({error: 'The desk changed while saving. Reload and retry.'}, 409);
    return json({items: next, revision: saved.etag});
  } catch {
    return json({error: 'Could not load or save the publishing desk. Try again.'}, 502);
  }
}

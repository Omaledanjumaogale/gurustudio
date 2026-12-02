import { error, type RequestHandler } from '@sveltejs/kit';
import { loadMedia, loadObject, verifyMediaId } from '$lib/server/media';
import type { MediaEnv } from '$lib/server/media';

const decodeSegment = (value: string) => decodeURIComponent(value).replace(/\.\./g, '');

/** `/api/media/<signed-token>` streams a generated render; `/api/media/object/<key>` the R2 archive. */
export const GET: RequestHandler = async ({ params, platform }) => {
  const env = (platform?.env ?? {}) as MediaEnv;
  const path = params.path ?? '';

  if (path.startsWith('object/')) {
    const key = path.slice('object/'.length).split('/').map(decodeSegment).join('/');
    const object = await loadObject(env, key);
    if (!object) throw error(404, 'Not found');
    return new Response(object.body, {
      headers: {
        'content-type': object.contentType,
        'cache-control': 'public, max-age=31536000, immutable',
        'x-content-type-options': 'nosniff'
      }
    });
  }

  const id = await verifyMediaId(env, decodeSegment(path));
  if (!id) throw error(403, 'Invalid media token');

  const stored = await loadMedia(env, id);
  if (stored) {
    return new Response(stored.bytes, {
      headers: { 'content-type': stored.contentType, 'cache-control': 'private, max-age=31536000, immutable' }
    });
  }

  if (env.R2_BUCKET) {
    const listed = await env.R2_BUCKET.list({ prefix: 'renders/', limit: 1000 }).catch(() => null);
    const match = listed?.objects.find((object) => object.key.includes(`/${id}.`));
    if (match) {
      const object = await loadObject(env, match.key);
      if (object) {
        return new Response(object.body, {
          headers: { 'content-type': object.contentType, 'cache-control': 'private, max-age=31536000, immutable' }
        });
      }
    }
  }

  throw error(404, 'Render not found or expired');
};

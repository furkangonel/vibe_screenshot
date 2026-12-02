/** Large immutable images are stored once; history and edits share the same strings. */
export const ASSET_PREFIX = 'vibe-asset:';
const known = new Map<string, string>();
let retainedBytes = 0;
const CACHE_BYTES = 32_000_000;
export function rememberAsset(data: string, id: string) {
  if (known.has(data)) return;
  if (data.length * 2 > CACHE_BYTES) return;
  while (known.size >= 256 || retainedBytes + data.length * 2 > CACHE_BYTES) {
    const oldest = known.keys().next().value!;
    retainedBytes -= oldest.length * 2;
    known.delete(oldest);
  }
  known.set(data, id);
  retainedBytes += data.length * 2;
}
export function knownAssetId(data: string) {
  return known.get(data);
}
export async function assetId(data: string) {
  const cached = known.get(data);
  if (cached) return cached;
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(data));
  const id = ASSET_PREFIX + [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('');
  // Cache hashes, not additional image copies. Limit retention across closed projects.
  rememberAsset(data, id);
  return id;
}
export function mapStrings<T>(value: T, transform: (value: string) => string): T {
  if (typeof value === 'string') return transform(value) as T;
  if (Array.isArray(value)) return value.map((item) => mapStrings(item, transform)) as T;
  if (value && typeof value === 'object')
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, mapStrings(item, transform)]),
    ) as T;
  return value;
}
export async function dehydrateAssets<T>(value: T) {
  const images = new Set<string>();
  mapStrings(value, (text) => {
    if (text.startsWith('data:image/')) images.add(text);
    return text;
  });
  const assets = [];
  // Hash sequentially to avoid allocating a full byte buffer for every image at once.
  for (const data of images) assets.push({ id: await assetId(data), data });
  const ids = new Map(assets.map((asset) => [asset.data, asset.id]));
  return { value: mapStrings(value, (text) => ids.get(text) ?? text), assets };
}
export function imagePayloadSize(value: unknown) {
  let size = 0;
  mapStrings(value, (text) => {
    if (text.startsWith('data:image/')) size += text.length;
    return text;
  });
  return size;
}

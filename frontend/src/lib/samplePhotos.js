// Display-only stand-in photos for reports that have no usable photo of
// their own. They are never sent to the API, never stored as an item's
// image_url by the app, and never seen by the matcher (which only uses
// image_hash). Each one is shown with a "Sample photo, not the actual item"
// badge.
//
// Documents (IDs, passports, bank cards…) deliberately never get a photo.

const P = '/images/products/';
const PHONES = [`${P}phone-1.jpg`, `${P}phone-2.jpg`, `${P}phone-3.jpg`];
const WALLETS = [`${P}wallet-leather.jpg`, `${P}wallet-black.jpg`];
const KEYS = [`${P}keys-and-wallet.jpg`];
const BACKPACKS = [`${P}backpack.jpg`];
const BAGS = [`${P}sling-bag.jpg`];
// Used when nothing more specific exists (e.g. hats, clothes, jewellery,
// earphones, "Other"): a real flat-lay of everyday belongings, never an emoji.
export const NEUTRAL_PHOTO = `${P}sling-bag.jpg`;

const DOCUMENT_CATEGORIES = new Set([
  'National ID', 'ID Card', 'Passport', 'Driving License', 'Student ID', 'Bank Card', 'Document',
]);

const BY_CATEGORY = {
  Smartphone: PHONES,
  Phone: PHONES,
  Wallet: WALLETS,
  Keys: KEYS,
  Backpack: BACKPACKS,
  Bag: BAGS,
};

// Title words (en / rw / fr) that point to one of the photos above, for
// reports filed under a broad category such as "Other".
const BY_TITLE_WORD = [
  [/\b(i ?phone|phone|smartphone|samsung|tecno|infinix|itel|nokia|telefoni|telefone|t[ée]l[ée]phone|portable)\b/i, PHONES],
  [/\b(wallet|purse|ipochi|portefeuille|porte-monnaie)\b/i, WALLETS],
  [/\b(keys?|keychain|urufunguzo|imfunguzo|cl[ée]s?)\b/i, KEYS],
  [/\b(backpack|school ?bag|sac [àa] dos)\b/i, BACKPACKS],
  [/\b(bag|handbag|isakoshi|umufuka|sac|sacoche)\b/i, BAGS],
];

export const isSamplePhoto = (url) => typeof url === 'string' && url.startsWith(P);
export const isDocument = (item) => DOCUMENT_CATEGORIES.has(item?.category);

function pick(list, item) {
  return list[Math.abs(Number(item?.id) || 0) % list.length];
}

/**
 * Sample photo for this item: by category, then by words in the title,
 * then the neutral photo. Documents get null (no photo, by design).
 */
export function samplePhotoFor(item) {
  if (!item || isDocument(item)) return null;
  const byCategory = BY_CATEGORY[item.category];
  if (byCategory) return pick(byCategory, item);
  const title = item.title || '';
  const byWord = BY_TITLE_WORD.find(([re]) => re.test(title));
  return byWord ? pick(byWord[1], item) : NEUTRAL_PHOTO;
}

// Photos uploaded before Cloudinary are stored as "/uploads/<file>" on the
// backend. On the deployed site the frontend and API are on different
// hosts, so resolve them against the API's origin.
const API_ORIGIN = (() => {
  try {
    const base = import.meta.env.VITE_API_URL;
    return base && /^https?:/.test(base) ? new URL(base).origin : '';
  } catch {
    return '';
  }
})();

export function resolveImageUrl(url) {
  return url && url.startsWith('/uploads/') && API_ORIGIN ? `${API_ORIGIN}${url}` : url;
}

/** What to show first for an item: its own photo, else a sample (flagged). */
export function displayPhoto(item) {
  if (item?.image_url && !isSamplePhoto(item.image_url)) {
    return { src: resolveImageUrl(item.image_url), sample: false };
  }
  const src = item?.image_url || samplePhotoFor(item);
  return src ? { src, sample: true } : null;
}

/**
 * The photo to try after `failedSrc` didn't load (e.g. an old upload that no
 * longer exists): the item's sample photo, then the neutral one. Returns
 * null for documents or when nothing is left to try.
 */
export function fallbackPhoto(item, failedSrc) {
  if (isDocument(item)) return null;
  const sample = samplePhotoFor(item);
  if (sample && sample !== failedSrc) return { src: sample, sample: true };
  if (failedSrc !== NEUTRAL_PHOTO) return { src: NEUTRAL_PHOTO, sample: true };
  return null;
}

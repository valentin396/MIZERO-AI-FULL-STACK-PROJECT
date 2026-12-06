// Display-only stand-in photos for reports that have no photo of their own.
// They are never sent to the API, never stored as an item's image_url by the
// app, and never seen by the matcher (which only uses image_hash). Each one
// is shown with a "Sample photo, not the actual item" badge.
//
// Documents (IDs, passports, bank cards…) deliberately never get a photo.

const P = '/images/products/';
const PHONES = [`${P}phone-1.jpg`, `${P}phone-2.jpg`, `${P}phone-3.jpg`];
const WALLETS = [`${P}wallet-leather.jpg`, `${P}wallet-black.jpg`];

const BY_CATEGORY = {
  Smartphone: PHONES,
  Phone: PHONES,
  Wallet: WALLETS,
  Keys: [`${P}keys-and-wallet.jpg`],
  Backpack: [`${P}backpack.jpg`],
  Bag: [`${P}sling-bag.jpg`],
};

export const isSamplePhoto = (url) => typeof url === 'string' && url.startsWith(P);

/** URL of a sample photo for this item, or null (documents, no match). */
export function samplePhotoFor(item) {
  const list = BY_CATEGORY[item?.category];
  if (!list) return null;
  return list[Math.abs(Number(item.id) || 0) % list.length];
}

/** What to show for an item: its own photo, else a sample (flagged). */
export function displayPhoto(item) {
  if (item?.image_url && !isSamplePhoto(item.image_url)) return { src: item.image_url, sample: false };
  const src = item?.image_url || samplePhotoFor(item);
  return src ? { src, sample: true } : null;
}

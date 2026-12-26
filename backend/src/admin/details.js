// The extra fields of products, reels and videos: the ones products-data.js has.
import { invalid } from './http.js';

const KEYS = {
  product: ['origin', 'planet', 'rating', 'reviewsCount', 'badge', 'image', 'gallery', 'desc', 'mantra', 'vidhi', 'benefits'],
  reel: ['duration', 'views', 'tag', 'thumb', 'summary'],
  video: ['duration', 'speaker', 'category', 'thumb', 'chapters', 'summary'],
};
const LISTS = ['gallery', 'benefits', 'chapters'];
const IMAGES = ['image', 'gallery', 'thumb'];
const NUMBERS = { rating: 5, reviewsCount: Number.MAX_SAFE_INTEGER };

// The pages put these into attributes and inline handlers without escaping, so
// quotes are refused, including ones written as HTML entities.
const isImage = (url) =>
  /^(assets\/|\/api\/v1\/media\/|https:\/\/)/.test(url) && !/["'`<>\s]|&(#|quot|apos|grave)/i.test(url);

function checkText(key, value) {
  if (typeof value !== 'string' || value.length > 5000 || value.includes('\0') || !value.isWellFormed()) {
    throw invalid(`${key} must be text of at most 5000 characters.`);
  }
  if (IMAGES.includes(key) && !isImage(value)) {
    throw invalid(`${key} must start with assets/, /api/v1/media/ or https:// and have no quotes, spaces or angle brackets.`);
  }
}

export function readDetails(kind, details) {
  if (!details || typeof details !== 'object' || Array.isArray(details)) throw invalid('Details are needed.');
  for (const [key, value] of Object.entries(details)) {
    if (!KEYS[kind].includes(key)) throw invalid(`${key.slice(0, 40)} is not a known field.`);
    if (Object.hasOwn(NUMBERS, key)) {
      if (!Number.isFinite(value) || value < 0 || value > NUMBERS[key]) throw invalid(`${key} is not a valid number.`);
    } else if (LISTS.includes(key)) {
      if (!Array.isArray(value) || value.length > 30) throw invalid(`${key} must be a list of at most 30 entries.`);
      for (const entry of value) checkText(key, entry);
    } else {
      checkText(key, value);
    }
  }
  return details;
}

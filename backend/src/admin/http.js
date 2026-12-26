export class HttpError extends Error {
  constructor(status, message, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export const invalid = (message) => new HttpError(400, message);
export const notFound = () => new HttpError(404, 'Not found.');
export const conflict = (message = 'Someone else changed this. Please reload and try again.') =>
  new HttpError(409, message, 'conflict');

export function idParam(request) {
  if (!/^\d{1,15}$/.test(request.params.id)) throw notFound();
  return Number(request.params.id);
}

// One line of text. Too long is refused rather than cut.
export function line(value, label, max, { required = false } = {}) {
  if (value != null && typeof value !== 'string') throw invalid(`${label} must be text.`);
  const text = (value ?? '').replace(/[\u0000-\u001f]+/g, ' ').trim().toWellFormed();
  if (required && !text) throw invalid(`${label} is needed.`);
  if (text.length > max) throw invalid(`${label} can be at most ${max} characters.`);
  return text;
}

export function flag(value, label) {
  if (typeof value !== 'boolean') throw invalid(`${label} must be true or false.`);
  return value;
}

export function oneOf(value, choices, label) {
  if (!choices.includes(value)) throw invalid(`${label} must be one of: ${choices.join(', ')}.`);
  return value;
}

// `target` holds ids only, never names, phone numbers or other personal data.
export async function audit(db, userId, action, target = null) {
  await db.query('INSERT INTO admin_audit (user_id, action, target) VALUES ($1, $2, $3)', [userId, action, target]);
}

import { createHash } from 'node:crypto';
import { store } from './_blobs.js';
import { BOOKINGS, fileType } from './_guest-pass.js';

export const applications = () => store('backstage-applications');
export const applicationIdPattern = /^[a-f0-9]{64}$/;
export const photoLimit = 2 * 1024 * 1024;

function field(form, name, limit, required = false) {
  const value = form.get(name);
  if (value !== null && typeof value !== 'string') throw new Error(`Invalid ${name}.`);
  const clean = (value || '').trim();
  if (required && !clean) throw new Error(`Enter your ${name}.`);
  if (clean.length > limit) throw new Error(`${name} must be ${limit} characters or fewer.`);
  return clean;
}

function linkedinProfile(value) {
  if (!value) return '';
  let url;
  try { url = new URL(value); } catch { throw new Error('Enter a LinkedIn profile URL.'); }
  if (url.protocol !== 'https:' || !['linkedin.com','www.linkedin.com'].includes(url.hostname) ||
      url.username || url.password || url.port || !/^\/in\/[^/]+\/?$/.test(url.pathname)) {
    throw new Error('Enter your LinkedIn profile URL, beginning https://www.linkedin.com/in/.');
  }
  return `https://www.linkedin.com${url.pathname.replace(/\/$/,'')}/`;
}

export async function readApplication(form) {
  const kind = form.get('kind');
  if (kind !== 'guest' && kind !== 'sponsor') throw new Error('Choose an application type.');
  if (form.get('permission') !== 'yes') throw new Error('Confirm we can review and reply to your application.');

  const name = field(form, 'name', 120, true);
  const email = field(form, 'email', 254, true).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Enter a valid email address.');
  const company = field(form, 'company', 160, kind === 'sponsor');
  const linkedin = linkedinProfile(field(form, 'LinkedIn profile', 500, kind === 'guest'));
  const show = field(form, 'show', 80, kind === 'guest');
  if (show && !Object.hasOwn(BOOKINGS, show)) throw new Error('Choose one of the listed podcasts.');
  const bio = field(form, 'bio', 1500, kind === 'guest');
  const reason = field(form, 'reason', 2500, true);
  const clientFollowup = kind === 'guest' && form.get('client-followup') === 'yes';

  let photo;
  const upload = form.get('photo');
  if (kind === 'guest' && upload && typeof upload !== 'string' && upload.size) {
    if (upload.size > photoLimit) throw new Error('Choose a photo of 2 MB or less.');
    const bytes = Buffer.from(await upload.arrayBuffer());
    const type = fileType(bytes);
    if (!type || type !== upload.type) throw new Error('Upload a JPG, PNG or WebP photo.');
    photo = {type, data: bytes.toString('base64')};
  }
  const submission = {kind, name, email, company, linkedin, show, bio, reason, clientFollowup};
  const id = createHash('sha256').update(JSON.stringify(submission)).update(photo?.data || '').digest('hex');
  return {...submission, id, receivedAt: new Date().toISOString(), ...(photo ? {photo} : {})};
}

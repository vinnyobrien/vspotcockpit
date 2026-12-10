export const videoChannels = ['YouTube Shorts', 'TikTok', 'Instagram Reels', 'LinkedIn video'];

export function trackDestinations(item) {
  return item.track === 'essay'
    ? ['LinkedIn article', 'Substack essay', 'V-Spot News']
    : [...item.videoChannels, 'V-Spot News', 'Substack distribution', 'LinkedIn distribution'];
}

export function newTrack(track) {
  return {
    id: crypto.randomUUID(), track, title: '', slug: '', source: '', byline: 'Vinny O’Brien',
    date: '', summary: '', body: '', playback: '', videoChannels: [], outcomes: {},
  };
}

export const releaseStates = ['Planned', 'Ready', 'Scheduled', 'Published', 'Blocked', 'Skipped'];
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function httpsUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password;
  } catch {
    return false;
  }
}

export function trackProblem(item) {
  if (!item || !['essay', 'short'].includes(item.track) || !/^[a-f0-9-]{36}$/.test(item.id || '')) return 'Choose a publishing track.';
  for (const key of ['title','slug','source','byline','date','summary','body','playback']) {
    if (typeof item[key] !== 'string') return 'The publishing record is incomplete.';
  }
  if (!item.title.trim() || !slugPattern.test(item.slug) || item.slug.length > 100) return 'Add a title and a lowercase slug using hyphens.';
  if (!Array.isArray(item.videoChannels) || item.videoChannels.some(channel => !videoChannels.includes(channel)) || new Set(item.videoChannels).size !== item.videoChannels.length) return 'Select supported video channels.';
  if (item.track === 'short' && !item.videoChannels.length) return 'Choose at least one video channel.';
  if (!item.outcomes || typeof item.outcomes !== 'object' || Array.isArray(item.outcomes)) return 'Publishing outcomes are invalid.';
  const destinations = trackDestinations(item);
  for (const [channel, record] of Object.entries(item.outcomes)) {
    if (!destinations.includes(channel) || !releaseStates.includes(record?.state) || typeof record.note !== 'string' || typeof record.url !== 'string') return 'A destination record is invalid.';
    if (record.url && !httpsUrl(record.url)) return `${channel} needs a valid HTTPS link.`;
    if (record.state === 'Published' && !record.url) return `Add the verified public URL for ${channel}.`;
    if (['Blocked', 'Skipped', 'Scheduled'].includes(record.state) && !record.note.trim()) return `Add the reason or schedule reference for ${channel}.`;
  }
  return '';
}

export function websiteEntry(item) {
  const links = Object.entries(item.outcomes)
    .filter(([channel, record]) => channel !== 'V-Spot News' && record.state === 'Published')
    .map(([label, record]) => ({label, href: record.url}));
  return {
    track: item.track, slug: item.slug, title: item.title, byline: item.byline,
    date: item.date, summary: item.summary,
    paragraphs: item.body.trim().split(/\n\s*\n/).filter(Boolean),
    ...(item.track === 'short' ? {playback: item.playback} : {}),
    links,
  };
}

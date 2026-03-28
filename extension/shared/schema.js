export const FIELDS = {
  url:        { label: 'Listing URL',       type: 'url',      placeholder: 'https://facebook.com/marketplace/item/…' },
  title:      { label: 'Title',             type: 'text',     placeholder: 'e.g. 2BR Apartment in Fremont' },
  price:      { label: 'Price ($/mo)',       type: 'number',   placeholder: '2500' },
  beds:       { label: 'Beds',              type: 'number',   placeholder: '2  (0 = Studio)' },
  baths:      { label: 'Baths',             type: 'number',   placeholder: '1',   step: '0.5' },
  sqft:       { label: 'Sq ft',             type: 'number',   placeholder: '850' },
  address:    { label: 'Address',           type: 'text',     placeholder: 'Fremont, Seattle, WA' },
  petPolicy:  { label: 'Pets',              type: 'select',   options: ['unknown', 'yes', 'no'] },
  laundry:    { label: 'Laundry',           type: 'select',   options: ['unknown', 'in-unit', 'in-building', 'none'] },
  parking:    { label: 'Parking',           type: 'select',   options: ['unknown', 'yes', 'no'] },
  pool:       { label: 'Pool',              type: 'select',   options: ['unknown', 'yes', 'no'] },
  gym:        { label: 'Gym',               type: 'select',   options: ['unknown', 'yes', 'no'] },
  balcony:    { label: 'Balcony',           type: 'select',   options: ['unknown', 'yes', 'no'] },
  ac:         { label: 'AC',                type: 'select',   options: ['unknown', 'yes', 'no'] },
  dishwasher: { label: 'Dishwasher',        type: 'select',   options: ['unknown', 'yes', 'no'] },
  rating:     { label: 'Google Rating (0–5)', type: 'number', placeholder: '4.2', step: '0.1' },
  reviews:    { label: 'Review Count',      type: 'number',   placeholder: '120' },
  distance:   { label: 'Distance (mi)',      type: 'number',   placeholder: '2.5', step: '0.1' },
  notes:      { label: 'Notes',             type: 'textarea', placeholder: 'Natural light, quiet street…' },
};

export function createListing(overrides = {}) {
  return {
    id:         crypto.randomUUID(),
    savedAt:    new Date().toISOString(),
    url:        '',
    title:      '',
    price:      null,
    beds:       null,
    baths:      null,
    sqft:       null,
    address:    '',
    petPolicy:  'unknown',
    laundry:    'unknown',
    parking:    'unknown',
    pool:       'unknown',
    gym:        'unknown',
    balcony:    'unknown',
    ac:         'unknown',
    dishwasher: 'unknown',
    rating:     null,
    reviews:    null,
    distance:   null,
    notes:      '',
    source:     'marketplace',
    ...overrides,
  };
}

export function generateTitle({ title, beds, baths, address } = {}) {
  if (title?.trim()) return title.trim();
  const loc   = address?.split(',')[0]?.trim();
  const bedsLabel = beds === 0 ? 'Studio' : (beds != null ? `${beds} bed` : null);
  const bathsLabel = baths != null && beds !== 0 ? `${baths} bath` : null;
  const roomPart = [bedsLabel, bathsLabel].filter(Boolean).join(' / ');
  if (roomPart && loc) return `${roomPart} — ${loc}`;
  if (roomPart)        return roomPart;
  if (loc)             return loc;
  return 'Untitled';
}

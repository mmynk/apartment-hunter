export function renderCards(listings, onDelete, onEdit, settings = {}) {
  const container = document.getElementById('cards-container');
  container.innerHTML = '';

  if (listings.length === 0) return;

  container.innerHTML = listings.map((l) => `
    <article class="listing-card">
      <header>
        <hgroup>
          <h3><a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.title || 'Untitled')}</a></h3>
          ${l.address ? `<p>${esc(l.address)}</p>` : ''}
        </hgroup>
        ${l.price != null ? `<strong class="price">$${l.price.toLocaleString()}<small>/mo</small></strong>` : ''}
      </header>

      <div class="card-stats">
        ${stat('Beds', l.beds === 0 ? 'Studio' : l.beds)}
        ${stat('Baths', l.baths)}
        ${stat('Sqft', l.sqft?.toLocaleString())}
        ${settings.showPetPolicy  !== false ? stat('Pets',       fmtEnum(l.petPolicy)) : ''}
        ${settings.showLaundry    !== false ? stat('Laundry',    fmtEnum(l.laundry))   : ''}
        ${settings.showParking    !== false ? stat('Parking',    fmtEnum(l.parking))   : ''}
        ${settings.showPool       ? stat('Pool',       fmtEnum(l.pool))       : ''}
        ${settings.showGym        ? stat('Gym',        fmtEnum(l.gym))        : ''}
        ${settings.showBalcony    ? stat('Balcony',    fmtEnum(l.balcony))    : ''}
        ${settings.showAC         ? stat('AC',         fmtEnum(l.ac))         : ''}
        ${settings.showDishwasher ? stat('Dishwasher', fmtEnum(l.dishwasher)) : ''}
        ${settings.showEnrichment !== false && l.rating   != null ? stat('Rating',   l.rating.toFixed(1) + ' ★')    : ''}
        ${settings.showEnrichment !== false && l.distance != null ? stat('Distance', l.distance.toFixed(1) + ' mi') : ''}
        ${l.score != null ? `<span class="stat score">${Math.round(l.score * 100)}<small>/100</small></span>` : ''}
      </div>

      ${l.notes ? `<p class="notes">${esc(l.notes)}</p>` : ''}

      <footer>
        <small>Saved ${new Date(l.savedAt).toLocaleDateString()}</small>
        <div class="card-actions">
          <button class="btn-edit"   data-id="${esc(l.id)}" aria-label="Edit listing">Edit</button>
          <button class="btn-delete" data-id="${esc(l.id)}" aria-label="Remove listing">Remove</button>
        </div>
      </footer>
    </article>
  `).join('');

  container.querySelectorAll('.btn-edit').forEach((btn) => {
    btn.addEventListener('click', () => onEdit(btn.dataset.id));
  });
  container.querySelectorAll('.btn-delete').forEach((btn) => {
    btn.addEventListener('click', () => onDelete(btn.dataset.id));
  });
}

function stat(label, value) {
  if (value == null || value === '—') return '';
  return `<span class="stat"><b>${esc(label)}</b>${esc(String(value))}</span>`;
}

function fmtEnum(val) {
  if (!val || val === 'unknown') return null;
  return val.replace(/-/g, '\u2011');
}

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

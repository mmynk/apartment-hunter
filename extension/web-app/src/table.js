let sortField = 'score';
let sortDir = -1; // -1 = descending, 1 = ascending

// Mapping from setting key → CSS class on the th and td for that column
const COL_SETTINGS = {
  showPetPolicy:  'col-petpolicy',
  showLaundry:    'col-laundry',
  showParking:    'col-parking',
  showPool:       'col-pool',
  showGym:        'col-gym',
  showBalcony:    'col-balcony',
  showAC:         'col-ac',
  showDishwasher: 'col-dishwasher',
  showEnrichment: 'col-enrichment',
};

export function renderTable(listings, onDelete, onEdit, settings = {}) {
  const tbody = document.getElementById('table-body');
  tbody.innerHTML = '';

  // Show/hide columns based on settings
  for (const [key, cls] of Object.entries(COL_SETTINGS)) {
    const visible = settings[key] ?? true;
    document.querySelectorAll(`.${cls}`).forEach((el) => { el.hidden = !visible; });
  }

  if (listings.length === 0) return;

  const sorted = [...listings].sort((a, b) => {
    const av = a[sortField];
    const bv = b[sortField];
    if (av == null && bv == null) return 0;
    if (av == null) return 1;
    if (bv == null) return -1;
    if (typeof av === 'string') return sortDir * av.localeCompare(bv);
    return sortDir * (av - bv);
  });

  tbody.innerHTML = sorted.map((l) => `
    <tr>
      <td><a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.title || 'Untitled')}</a></td>
      <td>${fmtPrice(l.price)}</td>
      <td>${l.beds === 0 ? 'Studio' : (l.beds ?? '—')}</td>
      <td>${l.baths ?? '—'}</td>
      <td>${l.sqft?.toLocaleString() ?? '—'}</td>
      <td>${esc(l.address || '—')}</td>
      <td class="col-petpolicy">${fmtEnum(l.petPolicy)}</td>
      <td class="col-laundry">${fmtEnum(l.laundry)}</td>
      <td class="col-parking">${fmtEnum(l.parking)}</td>
      <td class="col-pool">${fmtEnum(l.pool)}</td>
      <td class="col-gym">${fmtEnum(l.gym)}</td>
      <td class="col-balcony">${fmtEnum(l.balcony)}</td>
      <td class="col-ac">${fmtEnum(l.ac)}</td>
      <td class="col-dishwasher">${fmtEnum(l.dishwasher)}</td>
      <td class="col-enrichment">${l.rating != null ? l.rating.toFixed(1) + ' ★' : '—'}</td>
      <td class="col-enrichment">${l.distance != null ? l.distance.toFixed(1) : '—'}</td>
      <td class="score-cell">${l.score != null ? Math.round(l.score * 100) : '—'}</td>
      <td>
        <button class="btn-edit"   data-id="${esc(l.id)}" aria-label="Edit listing">✎</button>
        <button class="btn-delete" data-id="${esc(l.id)}" aria-label="Remove listing">✕</button>
      </td>
    </tr>
  `).join('');

  updateSortIndicators();

  tbody.querySelectorAll('.btn-edit').forEach((btn) => {
    btn.addEventListener('click', () => onEdit(btn.dataset.id));
  });
  tbody.querySelectorAll('.btn-delete').forEach((btn) => {
    btn.addEventListener('click', () => onDelete(btn.dataset.id));
  });
}

export function attachSortHandlers(onChange) {
  document.querySelectorAll('#listings-table th[data-sort]').forEach((th) => {
    th.addEventListener('click', () => {
      const field = th.dataset.sort;
      if (sortField === field) {
        sortDir *= -1;
      } else {
        sortField = field;
        sortDir = -1;
      }
      onChange();
    });
  });
}

function updateSortIndicators() {
  document.querySelectorAll('#listings-table th[data-sort]').forEach((th) => {
    th.classList.remove('sort-asc', 'sort-desc');
    if (th.dataset.sort === sortField) {
      th.classList.add(sortDir > 0 ? 'sort-asc' : 'sort-desc');
    }
  });
}

function fmtPrice(val) {
  return val != null ? '$' + val.toLocaleString() : '—';
}

function fmtEnum(val) {
  if (!val || val === 'unknown') return '—';
  return val.replace(/-/g, '\u2011'); // non-breaking hyphen
}

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

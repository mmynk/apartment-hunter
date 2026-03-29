import { createListing, generateTitle } from '../shared/schema.js';
import { loadSettings, saveSettings } from '../shared/settings.js';

const DRAFT_KEY = 'listing_draft';
const NUMERIC_FIELDS = ['price', 'beds', 'baths', 'sqft', 'rating', 'reviews', 'distance'];

const form = document.getElementById('listing-form');
const statusMsg = document.getElementById('status-msg');

// ── Helpers ────────────────────────────────────────────────────────────────

function showStatus(msg, isError = false) {
  statusMsg.textContent = msg;
  statusMsg.className = isError ? 'error' : 'success';
  setTimeout(() => { statusMsg.textContent = ''; statusMsg.className = ''; }, 3000);
}

function getFormValues() {
  const data = Object.fromEntries(new FormData(form));
  for (const f of NUMERIC_FIELDS) {
    data[f] = data[f] !== '' ? parseFloat(data[f]) : null;
  }
  return data;
}

function setFormValues(data) {
  for (const [key, val] of Object.entries(data)) {
    const el = form.elements[key];
    if (el && val != null) el.value = val;
  }
}

// ── Draft persistence (URL excluded — always live from current tab) ─────────

function saveDraft() {
  const values = getFormValues();
  delete values.url;
  chrome.storage.local.set({ [DRAFT_KEY]: values });
}

function restoreDraft() {
  return new Promise((resolve) => {
    chrome.storage.local.get({ [DRAFT_KEY]: null }, (result) => {
      if (result[DRAFT_KEY]) setFormValues(result[DRAFT_KEY]);
      resolve();
    });
  });
}

function clearDraft() {
  chrome.storage.local.remove(DRAFT_KEY);
}

// ── Settings ───────────────────────────────────────────────────────────────

// Map setting key → the fieldset element it controls
const SETTING_FIELDSETS = {
  showLaundry:    () => document.getElementById('fieldset-amenities'),
  showPetPolicy:  () => document.getElementById('fieldset-amenities'),
  showParking:    () => document.getElementById('fieldset-amenities'),
  showEnrichment: () => document.getElementById('fieldset-enrichment'),
};

// Individual amenity rows (for per-field hiding within the amenities fieldset)
const AMENITY_ROWS = {
  showLaundry:    'row-laundry',
  showPetPolicy:  'row-petPolicy',
  showParking:    'row-parking',
  showPool:       'row-pool',
  showGym:        'row-gym',
  showBalcony:    'row-balcony',
  showAC:         'row-ac',
  showDishwasher: 'row-dishwasher',
};

function applySettings(settings) {
  for (const [key, rowId] of Object.entries(AMENITY_ROWS)) {
    const el = document.getElementById(rowId);
    if (el) el.hidden = !settings[key];
  }
  const enrichment = document.getElementById('fieldset-enrichment');
  if (enrichment) enrichment.hidden = !settings.showEnrichment;

  // Sync checkboxes
  for (const key of Object.keys(AMENITY_ROWS)) {
    const cb = document.getElementById(`set-${key.replace('show', '').replace(/^./, (c) => c.toLowerCase())}`);
    if (cb) cb.checked = settings[key];
  }
  const cbEnrichment = document.getElementById('set-enrichment');
  if (cbEnrichment) cbEnrichment.checked = settings.showEnrichment;
}

async function initSettings() {
  const settings = await loadSettings();
  applySettings(settings);

  // Wire up checkboxes
  const pairs = [
    ['set-laundry',    'showLaundry'],
    ['set-petPolicy',  'showPetPolicy'],
    ['set-parking',    'showParking'],
    ['set-pool',       'showPool'],
    ['set-gym',        'showGym'],
    ['set-balcony',    'showBalcony'],
    ['set-ac',         'showAC'],
    ['set-dishwasher', 'showDishwasher'],
    ['set-enrichment', 'showEnrichment'],
  ];
  for (const [cbId, key] of pairs) {
    document.getElementById(cbId)?.addEventListener('change', async (e) => {
      const updated = await loadSettings();
      updated[key] = e.target.checked;
      await saveSettings(updated);
      applySettings(updated);
    });
  }
}

// ── Init ───────────────────────────────────────────────────────────────────

async function init() {
  await restoreDraft();
  await initSettings();

  // Always fetch the current tab URL — reflects whatever listing the user is on
  chrome.runtime.sendMessage({ type: 'GET_TAB_URL' }, (res) => {
    if (res?.url) form.elements.url.value = res.url;
  });

  form.addEventListener('input', saveDraft);
  form.addEventListener('change', saveDraft);
}

// ── Save ───────────────────────────────────────────────────────────────────

form.addEventListener('submit', (e) => {
  e.preventDefault();
  const values = getFormValues();
  values.title = generateTitle(values);
  const listing = createListing({ ...values, source: 'marketplace' });

  chrome.runtime.sendMessage({ type: 'SAVE_LISTING', listing }, (res) => {
    if (res?.ok) {
      showStatus('✓ Listing saved!');
      form.reset();
      clearDraft();
    } else {
      showStatus('Failed to save. Try again.', true);
    }
  });
});

// ── Clear ──────────────────────────────────────────────────────────────────

document.getElementById('btn-clear').addEventListener('click', () => {
  form.reset();
  clearDraft();
  showStatus('Form cleared.');
});

// ── Dashboard ──────────────────────────────────────────────────────────────

document.getElementById('btn-dashboard').addEventListener('click', () => {
  chrome.runtime.sendMessage({ type: 'OPEN_DASHBOARD' });
});

// Live-update URL field when the user navigates or switches tabs
chrome.runtime.onMessage.addListener((msg) => {
  if (msg.type === 'TAB_URL_CHANGED') {
    form.elements.url.value = msg.url ?? '';
  }
});

init();

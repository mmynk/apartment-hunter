import { scoreListings } from './score.js';
import { renderTable, attachSortHandlers } from './table.js';
import { renderCards } from './cards.js';
import { loadSettings, saveSettings } from '../../shared/settings.js';
import { generateTitle } from '../../shared/schema.js';
import { callAI, buildAnalysisPrompt, buildQAMessage, renderMarkdown } from './ai.js';

let allListings = [];
let currentView = 'table';
let currentSettings = {};
let chatHistory = []; // session only, not persisted

// ── Storage ────────────────────────────────────────────────────────────────

function loadListings() {
  return new Promise((resolve) => {
    chrome.storage.local.get({ listings: [] }, ({ listings }) => resolve(listings));
  });
}

async function deleteListing(id) {
  allListings = allListings.filter((l) => l.id !== id);
  chrome.storage.local.set({ listings: allListings });
  render();
}

// ── Edit listing ────────────────────────────────────────────────────────────

const editDialog = document.getElementById('edit-dialog');
const editForm   = document.getElementById('edit-form');
let   editingId  = null;

const NUMERIC_EDIT = ['price', 'beds', 'baths', 'sqft', 'rating', 'reviews', 'distance'];

function editListing(id) {
  const listing = allListings.find((l) => l.id === id);
  if (!listing) return;
  editingId = id;

  editForm.reset();
  for (const [key, val] of Object.entries(listing)) {
    const el = editForm.elements[key];
    if (el && val != null) el.value = val;
  }
  editDialog.showModal();
}

function getEditValues() {
  const data = Object.fromEntries(new FormData(editForm));
  for (const f of NUMERIC_EDIT) {
    data[f] = data[f] !== '' ? parseFloat(data[f]) : null;
  }
  return data;
}

editForm.addEventListener('submit', (e) => {
  e.preventDefault();
  if (!editingId) return;
  const values = getEditValues();
  values.title = generateTitle(values);
  allListings = allListings.map((l) =>
    l.id === editingId ? { ...l, ...values } : l
  );
  chrome.storage.local.set({ listings: allListings });
  editDialog.close();
  editingId = null;
  render();
});

document.getElementById('btn-edit-close').addEventListener('click', () => {
  editDialog.close();
  editingId = null;
});

// ── Render ─────────────────────────────────────────────────────────────────

function filterListings() {
  const q = document.getElementById('search').value.toLowerCase().trim();
  if (!q) return allListings;
  return allListings.filter((l) =>
    [l.title, l.address, l.notes].some((f) => f?.toLowerCase().includes(q))
  );
}

function render() {
  const filtered = scoreListings(filterListings());
  const isEmpty = filtered.length === 0 && allListings.length === 0;
  const noResults = filtered.length === 0 && allListings.length > 0;
  const isAI = currentView === 'ai';

  document.getElementById('listing-count').textContent =
    `${allListings.length} listing${allListings.length !== 1 ? 's' : ''}`;

  document.getElementById('empty-state').hidden = isAI || !isEmpty;
  document.getElementById('no-results').hidden  = isAI || !noResults;
  document.getElementById('view-table').hidden  = isAI || currentView !== 'table' || isEmpty || noResults;
  document.getElementById('view-cards').hidden  = isAI || currentView !== 'cards' || isEmpty || noResults;
  document.getElementById('view-ai').hidden     = !isAI;

  if (!isAI) {
    renderTable(filtered, deleteListing, editListing, currentSettings);
    renderCards(filtered, deleteListing, editListing, currentSettings);
  }
}

// ── View toggle ────────────────────────────────────────────────────────────

function setView(view) {
  currentView = view;
  document.getElementById('view-table').hidden = view !== 'table';
  document.getElementById('view-cards').hidden = view !== 'cards';
  document.getElementById('view-ai').hidden    = view !== 'ai';
  document.getElementById('btn-table-view').classList.toggle('active', view === 'table');
  document.getElementById('btn-card-view').classList.toggle('active', view === 'cards');
  document.getElementById('btn-ai-view').classList.toggle('active', view === 'ai');
}

// ── AI view ────────────────────────────────────────────────────────────────

function showAISetup() {
  document.getElementById('ai-setup').hidden = false;
  document.getElementById('ai-main').hidden  = true;
  // Pre-select saved provider
  document.getElementById('ai-provider').value = currentSettings.apiProvider || 'anthropic';
}

function showAIMain() {
  document.getElementById('ai-setup').hidden = true;
  document.getElementById('ai-main').hidden  = false;
}

function setAILoading(busy) {
  document.getElementById('btn-analyse').disabled = busy;
  document.getElementById('btn-ask').disabled     = busy;
  document.getElementById('btn-analyse').textContent = busy ? 'Analysing…' : 'Analyse my listings';
}

function appendChatMessage(role, html) {
  const history = document.getElementById('ai-history');
  const div = document.createElement('div');
  div.className = `chat-msg chat-${role}`;
  div.innerHTML = html;
  history.appendChild(div);
  history.scrollTop = history.scrollHeight;
}

async function handleAnalyse() {
  if (!allListings.length) {
    document.getElementById('ai-response').innerHTML = '<p class="ai-placeholder">No listings saved yet.</p>';
    return;
  }
  setAILoading(true);
  try {
    const prompt = buildAnalysisPrompt(scoreListings(allListings), currentSettings);
    const messages = [{ role: 'user', content: prompt }];
    const response = await callAI(messages, currentSettings.apiProvider, currentSettings.apiKey);
    document.getElementById('ai-response').innerHTML = renderMarkdown(response);
    // Seed chat history so follow-ups have the analysis as context
    chatHistory = [...messages, { role: 'assistant', content: response }];
  } catch (err) {
    document.getElementById('ai-response').innerHTML = `<p class="ai-error">Error: ${err.message}</p>`;
  } finally {
    setAILoading(false);
  }
}

async function handleAsk() {
  const input = document.getElementById('ai-question');
  const question = input.value.trim();
  if (!question) return;
  input.value = '';

  appendChatMessage('user', `<p>${question.replace(/</g, '&lt;')}</p>`);

  // If no analysis has been done yet, seed context from listings
  if (chatHistory.length === 0) {
    const prompt = buildAnalysisPrompt(scoreListings(allListings), currentSettings);
    chatHistory = [{ role: 'user', content: prompt + '\n\nJust say "Got it, ask me anything about these listings."' }];
  }

  chatHistory.push(buildQAMessage(question));
  setAILoading(true);

  try {
    const response = await callAI(chatHistory, currentSettings.apiProvider, currentSettings.apiKey);
    chatHistory.push({ role: 'assistant', content: response });
    appendChatMessage('assistant', renderMarkdown(response));
  } catch (err) {
    appendChatMessage('assistant', `<p class="ai-error">Error: ${err.message}</p>`);
  } finally {
    setAILoading(false);
  }
}

function initAIView() {
  // Show setup or main depending on whether a key exists
  if (currentSettings.apiKey) {
    showAIMain();
  } else {
    showAISetup();
  }

  document.getElementById('btn-save-key').addEventListener('click', async () => {
    const key      = document.getElementById('ai-key-input').value.trim();
    const provider = document.getElementById('ai-provider').value;
    if (!key) return;
    currentSettings = { ...currentSettings, apiKey: key, apiProvider: provider };
    await saveSettings(currentSettings);
    document.getElementById('ai-key-input').value = '';
    showAIMain();
  });

  document.getElementById('btn-change-key').addEventListener('click', showAISetup);
  document.getElementById('btn-analyse').addEventListener('click', handleAnalyse);
  document.getElementById('btn-ask').addEventListener('click', handleAsk);

  document.getElementById('ai-question').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleAsk(); }
  });
}

// ── Init ───────────────────────────────────────────────────────────────────

async function init() {
  if (typeof chrome === 'undefined' || !chrome.storage) {
    document.body.innerHTML = `
      <main style="padding:2rem;text-align:center">
        <p>This page must be opened via the Apartment Hunter extension.</p>
        <p><small>In Chrome: go to a listing, click the extension icon, then "Open Dashboard".</small></p>
      </main>`;
    return;
  }

  [allListings, currentSettings] = await Promise.all([loadListings(), loadSettings()]);

  // Re-render if settings change (e.g. user toggles a field in the panel)
  chrome.storage.onChanged.addListener((changes) => {
    if (changes.settings) {
      currentSettings = { ...currentSettings, ...changes.settings.newValue };
      render();
    }
  });

  attachSortHandlers(render);
  document.getElementById('search').addEventListener('input', render);
  document.getElementById('btn-table-view').addEventListener('click', () => setView('table'));
  document.getElementById('btn-card-view').addEventListener('click', () => setView('cards'));
  document.getElementById('btn-ai-view').addEventListener('click', () => setView('ai'));

  initAIView();

  // Live-update when the extension saves a new listing in another tab
  chrome.storage.onChanged.addListener((changes) => {
    if (changes.listings) {
      allListings = changes.listings.newValue ?? [];
      render();
    }
  });

  render();
}

init();

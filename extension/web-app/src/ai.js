// ── API calls ──────────────────────────────────────────────────────────────

/**
 * messages: [{ role: 'user'|'assistant', content: string }, ...]
 * Returns the assistant's response text.
 */
export async function callAI(messages, provider, key) {
  switch (provider) {
    case 'anthropic': return callAnthropic(messages, key);
    case 'openai':    return callOpenAI(messages, key);
    case 'gemini':    return callGemini(messages, key);
    default: throw new Error(`Unknown provider: ${provider}`);
  }
}

async function callAnthropic(messages, key) {
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': key,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true',
    },
    body: JSON.stringify({
      model: 'claude-sonnet-4-6',
      max_tokens: 1500,
      messages,
    }),
  });
  if (!res.ok) throw new Error(`Anthropic error ${res.status}: ${await res.text()}`);
  const data = await res.json();
  return data.content[0].text;
}

async function callOpenAI(messages, key) {
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${key}`,
    },
    body: JSON.stringify({
      model: 'gpt-4o',
      max_tokens: 1500,
      messages,
    }),
  });
  if (!res.ok) throw new Error(`OpenAI error ${res.status}: ${await res.text()}`);
  const data = await res.json();
  return data.choices[0].message.content;
}

async function callGemini(messages, key) {
  // Gemini uses a different message format
  const contents = messages.map((m) => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: m.content }],
  }));
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent?key=${encodeURIComponent(key)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents }),
    }
  );
  if (!res.ok) throw new Error(`Gemini error ${res.status}: ${await res.text()}`);
  const data = await res.json();
  return data.candidates[0].content.parts[0].text;
}

// ── Prompt builder ─────────────────────────────────────────────────────────

export function buildAnalysisPrompt(listings, settings) {
  const cols = getActiveColumns(settings);
  const header = cols.map((c) => c.label).join(' | ');
  const divider = cols.map(() => '---').join(' | ');
  const rows = listings.map((l) =>
    cols.map((c) => fmt(l[c.key], c.key)).join(' | ')
  );

  const table = [header, divider, ...rows].join('\n');
  const priorities = buildPriorities(settings);

  return `You are helping me decide which apartment to rent. Here are my saved listings:

${table}

My priorities:
${priorities}

Please:
1. Briefly assess each listing (1–2 sentences: key strengths and any red flags)
2. Recommend your top pick(s) and explain the reasoning
3. Call out the most important trade-offs between the top options
4. Flag any listings where important data is missing

Be direct and practical. I'm a real person making a real decision.`;
}

export function buildQAMessage(question) {
  return { role: 'user', content: question };
}

// ── Column + priority helpers ──────────────────────────────────────────────

function getActiveColumns(settings) {
  const always = [
    { key: 'title',    label: 'Title' },
    { key: 'price',    label: 'Price/mo' },
    { key: 'beds',     label: 'Beds' },
    { key: 'baths',    label: 'Baths' },
    { key: 'sqft',     label: 'Sqft' },
    { key: 'address',  label: 'Address' },
  ];
  const optional = [
    { key: 'laundry',    label: 'Laundry',    setting: 'showLaundry' },
    { key: 'petPolicy',  label: 'Pets',       setting: 'showPetPolicy' },
    { key: 'parking',    label: 'Parking',    setting: 'showParking' },
    { key: 'pool',       label: 'Pool',       setting: 'showPool' },
    { key: 'gym',        label: 'Gym',        setting: 'showGym' },
    { key: 'balcony',    label: 'Balcony',    setting: 'showBalcony' },
    { key: 'ac',         label: 'AC',         setting: 'showAC' },
    { key: 'dishwasher', label: 'Dishwasher', setting: 'showDishwasher' },
    { key: 'rating',     label: 'Rating',     setting: 'showEnrichment' },
    { key: 'distance',   label: 'Dist(mi)',   setting: 'showEnrichment' },
  ];
  const notes = [{ key: 'notes', label: 'Notes' }];

  return [
    ...always,
    ...optional.filter((c) => settings[c.setting] !== false),
    ...notes,
  ];
}

function buildPriorities(settings) {
  const lines = [];
  if (settings.showLaundry)    lines.push('- Laundry type matters to me (prefer in-unit)');
  if (settings.showEnrichment) lines.push('- Google rating and distance from reference point are relevant');
  if (!settings.showPetPolicy) lines.push('- Pet policy is not relevant (I have no pets)');
  if (!settings.showParking)   lines.push('- Parking is not relevant');
  if (lines.length === 0)      lines.push('- No specific priorities set beyond price and size');
  return lines.join('\n');
}

function fmt(val, key) {
  if (val == null || val === '') return '—';
  if (key === 'price')    return `$${Number(val).toLocaleString()}`;
  if (key === 'rating')   return `${val}/5`;
  if (key === 'distance') return `${val}mi`;
  return String(val);
}

// ── Markdown renderer ──────────────────────────────────────────────────────

/**
 * Minimal markdown → HTML. Handles the most common patterns AI uses in responses.
 * No external library — MV3 blocks CDN scripts.
 */
export function renderMarkdown(md) {
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  const lines = md.split('\n');
  const out = [];
  let inList = false;

  for (const raw of lines) {
    const line = raw.trimEnd();

    // Headings
    if (/^### /.test(line)) { closeList(); out.push(`<h3>${inline(esc(line.slice(4)))}</h3>`); continue; }
    if (/^## /.test(line))  { closeList(); out.push(`<h2>${inline(esc(line.slice(3)))}</h2>`); continue; }
    if (/^# /.test(line))   { closeList(); out.push(`<h1>${inline(esc(line.slice(2)))}</h1>`); continue; }

    // Bullet list items
    if (/^[-*] /.test(line)) {
      if (!inList) { out.push('<ul>'); inList = true; }
      out.push(`<li>${inline(esc(line.slice(2)))}</li>`);
      continue;
    }

    // End of a list
    if (inList && line.trim() === '') { out.push('</ul>'); inList = false; out.push('<br>'); continue; }
    if (inList) { out.push('</ul>'); inList = false; }

    // Blank line → paragraph break
    if (line.trim() === '') { out.push('<br>'); continue; }

    // Regular paragraph line
    out.push(`<p>${inline(esc(line))}</p>`);
  }

  if (inList) out.push('</ul>');
  return out.join('');

  function closeList() {
    if (inList) { out.push('</ul>'); inList = false; }
  }

  function inline(s) {
    return s
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.+?)\*/g,     '<em>$1</em>')
      .replace(/`(.+?)`/g,       '<code>$1</code>');
  }
}

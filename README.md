# Apartment Hunter

A Chrome extension for comparing rental listings from Facebook Marketplace. Save listings while browsing, score them automatically, and get AI-powered recommendations.

## Features

- **Side panel form** — stays open while you copy-paste from listings; draft auto-saves so nothing is lost
- **Dashboard** — sortable table and card views with configurable columns
- **Scoring** — weighted formula (price, Google rating, review count, distance) normalised to 0–100
- **Edit listings** — update any saved listing via the dashboard without re-entering everything
- **AI analysis** — one-shot analysis + Q&A chat using your own API key (Anthropic, OpenAI, or Gemini)
- **Configurable fields** — hide fields you don't care about (pets, parking, pool, gym, etc.)

## Project structure

```
extension/
  manifest.json          Chrome MV3 manifest
  background.js          Service worker (message hub + side panel opener)
  shared/
    schema.js            Listing schema, createListing(), generateTitle()
    settings.js          DEFAULT_SETTINGS, loadSettings(), saveSettings()
  side-panel/
    panel.html / .js     Entry form shown in the Chrome side panel
    panel.css
  web-app/
    index.html           Dashboard (table / cards / AI views)
    src/
      main.js            App orchestration, edit dialog, AI view wiring
      score.js           Weighted scoring (min-max normalised)
      table.js           Sortable table renderer
      cards.js           Card grid renderer
      ai.js              API calls (Anthropic / OpenAI / Gemini) + prompt builder + markdown renderer
    styles/
      main.css
```

## Installing

1. Open `chrome://extensions`
2. Enable **Developer mode**
3. Click **Load unpacked** and select the `extension/` folder
4. Navigate to a Facebook Marketplace listing and click the extension icon to open the side panel

## AI setup

The AI tab uses a bring-your-own-token approach — your key is stored locally in `chrome.storage.local` and never sent anywhere except directly to the provider's API.

Supported providers:

| Provider | Model |
|---|---|
| Anthropic | claude-sonnet-4-6 |
| OpenAI | gpt-4o |
| Gemini | gemini-3-flash-preview |

## Scoring formula

```
score = 0.2 × (1 − norm_price)
      + 0.4 × norm_rating
      + 0.2 × norm_reviews
      + 0.2 × (1 − norm_distance)
```

Values are min-max normalised across all saved listings. Scores are only calculated when at least 2 listings are saved and at least one field varies between them.

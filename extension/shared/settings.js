export const SETTINGS_KEY = 'settings';

export const DEFAULT_SETTINGS = {
  showLaundry:     true,
  showPetPolicy:   true,
  showParking:     true,
  showPool:        false,
  showGym:         false,
  showBalcony:     false,
  showAC:          false,
  showDishwasher:  false,
  showEnrichment:  true,  // rating / reviews / distance section
  apiProvider:     'anthropic',  // 'anthropic' | 'openai' | 'gemini'
  apiKey:          '',
};

export function loadSettings() {
  return new Promise((resolve) => {
    chrome.storage.local.get({ [SETTINGS_KEY]: DEFAULT_SETTINGS }, (result) => {
      resolve({ ...DEFAULT_SETTINGS, ...result[SETTINGS_KEY] });
    });
  });
}

export function saveSettings(settings) {
  return new Promise((resolve) => {
    chrome.storage.local.set({ [SETTINGS_KEY]: settings }, resolve);
  });
}

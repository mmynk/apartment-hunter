// Open the side panel when the toolbar icon is clicked
chrome.action.onClicked.addListener((tab) => {
  chrome.sidePanel.open({ windowId: tab.windowId });
});

// Forward active-tab URL changes to the side panel
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status !== 'complete' || !tab.active) return;
  chrome.runtime.sendMessage({ type: 'TAB_URL_CHANGED', url: tab.url });
});

chrome.tabs.onActivated.addListener(({ tabId }) => {
  chrome.tabs.get(tabId, (tab) => {
    chrome.runtime.sendMessage({ type: 'TAB_URL_CHANGED', url: tab.url });
  });
});

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  switch (msg.type) {
    case 'GET_TAB_URL': {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        sendResponse({ url: tabs[0]?.url ?? '' });
      });
      return true; // keep message channel open for async response
    }

    case 'SAVE_LISTING': {
      chrome.storage.local.get({ listings: [] }, ({ listings }) => {
        listings.push(msg.listing);
        chrome.storage.local.set({ listings }, () => sendResponse({ ok: true }));
      });
      return true;
    }

    case 'DELETE_LISTING': {
      chrome.storage.local.get({ listings: [] }, ({ listings }) => {
        const updated = listings.filter((l) => l.id !== msg.id);
        chrome.storage.local.set({ listings: updated }, () => sendResponse({ ok: true }));
      });
      return true;
    }

    case 'OPEN_DASHBOARD': {
      chrome.tabs.create({ url: chrome.runtime.getURL('web-app/index.html') });
      sendResponse({ ok: true });
      break;
    }
  }
});

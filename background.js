// Listens for messages from the content script
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!sender.tab) return;
  
  const tabId = sender.tab.id;
  
  chrome.storage.sync.get(['enabled'], (result) => {
    const isEnabled = result.enabled !== false; // Default to true
    
    if (!isEnabled) {
      // If extension is disabled forcefully unmute if it was muted by us
      chrome.tabs.update(tabId, { muted: false });
      return;
    }

    if (message.action === 'mute') {
      chrome.tabs.update(tabId, { muted: true });
      console.log(`[IPL Ad Muter] Tab ${tabId} MUTED.`);
    } else if (message.action === 'unmute') {
      chrome.tabs.update(tabId, { muted: false });
      console.log(`[IPL Ad Muter] Tab ${tabId} UNMUTED.`);
    }
  });
});

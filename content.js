// content.js - Primary Bridge Layer

console.log('[IPL Ad Muter] Content Bridge Initialized! Injecting AI Scanner...');

// By injecting scanner.js directly into the DOM as a native script,
// it bypasses extension CSP limits and can load the remote Tesseract AI engine!
const script = document.createElement('script');
script.src = chrome.runtime.getURL('scanner.js');
(document.head || document.documentElement).appendChild(script);

let isMuted = false;

// Listen for the AI Engine's commands from inside the webpage
window.addEventListener('message', (event) => {
    if (event.source !== window || !event.data || event.data.source !== 'IPL_MUTER_SCANNER') return;
    
    if (event.data.action === 'mute' && !isMuted) {
        isMuted = true;
        chrome.runtime.sendMessage({ action: 'mute' });
    } else if (event.data.action === 'unmute' && isMuted) {
        isMuted = false;
        chrome.runtime.sendMessage({ action: 'unmute' });
    }
});

// Relay the popup toggle state to the AI Engine
chrome.runtime.onMessage.addListener((request) => {
    if (request.action === 'toggleEnable') {
        window.postMessage({ source: 'IPL_MUTER_EXTENSION', enabled: request.data.enabled }, '*');
        
        // Safety switch
        if (!request.data.enabled && isMuted) {
            isMuted = false;
            chrome.runtime.sendMessage({ action: 'unmute' });
        }
    }
});

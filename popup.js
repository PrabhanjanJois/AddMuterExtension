document.addEventListener('DOMContentLoaded', () => {
    const toggleButton = document.getElementById('toggleButton');
    const statusText = document.getElementById('statusText');
    const pulseDot = document.getElementById('pulseDot');
    const statusFooterText = document.getElementById('statusFooterText');

    // Load initial state
    chrome.storage.sync.get(['enabled'], (result) => {
        const isEnabled = result.enabled !== false; // Default to true if undefined
        toggleButton.checked = isEnabled;
        updateStatusText(isEnabled);
    });

    // Handle toggle
    toggleButton.addEventListener('change', () => {
        const isEnabled = toggleButton.checked;
        chrome.storage.sync.set({ enabled: isEnabled });
        updateStatusText(isEnabled);
    });

    function updateStatusText(isEnabled) {
        statusText.textContent = isEnabled ? 'Active' : 'Inactive';
        statusText.style.color = isEnabled ? 'var(--success)' : '#EF4444'; 
        
        if (isEnabled) {
            pulseDot.style.animation = 'pulse 2s infinite';
            pulseDot.style.backgroundColor = 'var(--success)';
            statusFooterText.textContent = 'Listening for ads...';
        } else {
            pulseDot.style.animation = 'none';
            pulseDot.style.backgroundColor = 'var(--text-muted)';
            statusFooterText.textContent = 'Muter is paused';
        }
    }
});

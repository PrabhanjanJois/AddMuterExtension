document.addEventListener('DOMContentLoaded', () => {
    const toggleButton = document.getElementById('toggleButton');
    const statusText = document.getElementById('statusText');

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
        statusText.innerHTML = `Status: <strong style="color: ${isEnabled ? '#0ca678' : '#e03131'}">${isEnabled ? 'ON' : 'OFF'}</strong>`;
    }
});

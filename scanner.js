// scanner.js - SMART Context Detection Engine (CV Math Model)

console.log('[IPL Ad Muter] Reverting back to the highly-accurate Smart CV Engine (v3).');

let extensionEnabled = true;
let isLivePlayDetected = true;
let checkInterval = null;

// Buffers
let historyBuffers = {
    topLeft: { data: null },
    bottom: { data: null },
    centerScene: { data: null } // For Cut detection
};

let cutTimestamps = []; 
let emptyCycleCount = 0; 
let liveCycleCount = 0; 

// ==========================================
// COLOR CLASSIFICATIONS
// ==========================================
function RGBtoHSL(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    let h, s, l = (max + min) / 2;
    if (max !== min) {
        const d = max - min;
        s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
        if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
        else if (max === g) h = (b - r) / d + 2;
        else if (max === b) h = (r - g) / d + 4;
        h /= 6;
    } else { h = s = 0; }
    return { h: h * 360, s, l };
}

function isGrassGreen(r, g, b) {
    const { h, s, l } = RGBtoHSL(r, g, b);
    // Yellow-green to bluish-green
    return (h > 60 && h < 160) && (s > 0.15) && (l > 0.15 && l < 0.85);
}

function isPitchDirt(r, g, b) {
    const { h, s, l } = RGBtoHSL(r, g, b);
    // Brown, beige, yellowish dirt. Very common in cricket shots.
    return (h > 15 && h < 60) && (s > 0.10) && (l > 0.15 && l < 0.85);
}


// ==========================================
// CENTRAL HEURISTIC MATRIX (Grass, Dirt, Cuts, Black)
// ==========================================
function processMainHeuristics(video) {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    // Optimize performance: 50x50 resolution
    canvas.width = 50; canvas.height = 50;
    
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const frameData = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    
    let grassCount = 0, dirtCount = 0, blackCount = 0, frameDifference = 0;
    const previousPixels = historyBuffers.centerScene.data;

    for (let i = 0; i < frameData.length; i += 4) {
        const r = frameData[i], g = frameData[i+1], b = frameData[i+2];

        // 1. Black Frame Detector
        if (r < 15 && g < 15 && b < 15) blackCount++;

        // 2. Grass Detector
        if (isGrassGreen(r, g, b)) grassCount++;

        // 3. Center Pitch Detector
        // Checking the very middle of the screen
        const pixelIndex = i / 4;
        const x = pixelIndex % canvas.width;
        const y = Math.floor(pixelIndex / canvas.width);
        
        if (x > 15 && x < 35 && y > 15 && y < 35) {
            if (isPitchDirt(r, g, b)) dirtCount++;
        }

        // 4. Scene Cut/Motion Detector
        if (previousPixels) {
            const diff = Math.abs(r - previousPixels[i]) + Math.abs(g - previousPixels[i+1]) + Math.abs(b - previousPixels[i+2]);
            frameDifference += diff;
        }
    }
    
    historyBuffers.centerScene.data = frameData;

    // A massive frame difference indicates a camera switch
    const isSceneCut = previousPixels && (frameDifference > 280000); 

    return {
        grassPercentage: (grassCount / 2500) * 100,
        centerDirtPercentage: (dirtCount / 400) * 100, // 20x20 square = 400 center pixels
        isBlackTransition: (blackCount / 2500) > 0.95,
        isSceneCut: isSceneCut
    };
}


// ==========================================
// STATIC UI DETECTOR (Checks for IPL Logo & Scorecard)
// ==========================================
function checkStaticRegion(video, xPct, yPct, wPct, hPct, historyBuffer, requireWhite = false) {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    
    canvas.width = Math.max(10, Math.floor(video.videoWidth * wPct / 10));
    canvas.height = Math.max(10, Math.floor(video.videoHeight * hPct / 10));

    const sx = video.videoWidth * xPct, sy = video.videoHeight * yPct;
    const sw = video.videoWidth * wPct, sh = video.videoHeight * hPct;

    ctx.drawImage(video, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
    const currentPixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;

    let validStationary = 0;
    const totalPixels = canvas.width * canvas.height;
    const previousPixels = historyBuffer.data;

    if (previousPixels && previousPixels.length === currentPixels.length) {
        for (let i = 0; i < currentPixels.length; i += 4) {
            const r = currentPixels[i], g = currentPixels[i+1], b = currentPixels[i+2];

            // BLACK BAR REJECTION: Defeat ad letterboxing
            if (r < 25 && g < 25 && b < 25) continue; 

            const diff = Math.abs(r - previousPixels[i]) + Math.abs(g - previousPixels[i+1]) + Math.abs(b - previousPixels[i+2]);
            
            // Increased to 55 to absorb video compression macro-blocking noise
            if (diff < 55) {
                if (requireWhite) {
                    // Lowered brightness requirement slightly to allow for transparent pixels
                    if (r > 145 && g > 145 && b > 145) validStationary++;
                } else {
                    validStationary++;
                }
            } 
        }
    }

    historyBuffer.data = currentPixels;
    return (validStationary / totalPixels) * 100;
}


// ==========================================
// MASTER ALGORITHM LOOP
// ==========================================
function runAlgorithm() {
    if (!extensionEnabled) return;
    const video = document.querySelector('video');
    if (!video || video.videoWidth === 0 || video.paused) return; 

    try {
        const stats = processMainHeuristics(video);
        // Focused Top-Left Box explicitly searching for the White TATA IPL graphics
        const topLeftStatic = checkStaticRegion(video, 0.01, 0.02, 0.15, 0.15, historyBuffers.topLeft, true);
        const bottomStatic = checkStaticRegion(video, 0, 0.80, 1, 0.20, historyBuffers.bottom, false);
        
        // Track camera cuts
        const now = Date.now();
        if (stats.isSceneCut) cutTimestamps.push(now);
        cutTimestamps = cutTimestamps.filter(t => now - t < 5000);
        const cameraCutAdWarning = cutTimestamps.length >= 4;

        // Lowered to 0.8% so we just need a tiny fragment of stationary white to keep the engine happy
        const hasLeftLogo = topLeftStatic > 0.8;
        const hasGrass = stats.grassPercentage > 6;
        const hasDirt = stats.centerDirtPercentage > 15;
        const hasScorecard = bottomStatic > 2.5;

        console.log(`[CV Engine] Logo Found: ${hasLeftLogo}`);

        // AGGRESSIVE AD DETECTORS (Commented out to isolate Logo tracking)
        /*
        if (stats.isBlackTransition || cameraCutAdWarning) {
            emptyCycleCount = 99; // Force immediate mute!
            liveCycleCount = 0;
        }
        */

        // MATCH DETECTORS - Currently strictly testing the Logo Anchor
        const isMatchCharacteristicsVisible = hasLeftLogo;

        // DECISION TREE (Fully isolated to Logo only)
        if (isMatchCharacteristicsVisible) {
            
            emptyCycleCount = 0; 
            liveCycleCount++;
            
            // Require 3 consecutive live frames to safely unmute
            if (!isLivePlayDetected && liveCycleCount >= 3) {
                isLivePlayDetected = true;
                console.log('-> DECISION: Context is LIVE Match. UNMUTING.');
                window.postMessage({ source: 'IPL_MUTER_SCANNER', action: 'unmute' }, '*');
            }
        } else {
            
            liveCycleCount = 0; 
            emptyCycleCount++;
            
            // Require 4 consecutive empty frames to mute (prevents flickering from video compression)
            if (emptyCycleCount >= 4 && isLivePlayDetected) {
                isLivePlayDetected = false;
                console.log('-> DECISION: Anchors lost. Context is an AD. MUTING.');
                window.postMessage({ source: 'IPL_MUTER_SCANNER', action: 'mute' }, '*');
            }
        }
    } catch (e) {
        console.error('[IPL Engine] Canvas capture failed.', e);
    }
}

function startScanner() {
    if (!checkInterval) {
        console.log('[IPL Ad Muter] Starting High-Speed CV Engine...');
        checkInterval = setInterval(runAlgorithm, 250);
    }
}

function stopScanner() {
    if (checkInterval) {
        clearInterval(checkInterval);
        checkInterval = null;
        console.log('[IPL Ad Muter] Engine stopped.');
        if (!isLivePlayDetected) {
            isLivePlayDetected = true;
            window.postMessage({ source: 'IPL_MUTER_SCANNER', action: 'unmute' }, '*');
        }
    }
}

window.addEventListener('message', (event) => {
    if (event.source !== window || !event.data || event.data.source !== 'IPL_MUTER_EXTENSION') return;
    extensionEnabled = event.data.enabled;
    if (extensionEnabled) startScanner();
    else stopScanner();
});

if (extensionEnabled) startScanner();

/**
 * Background Service Worker for Terminal Fix Extension
 */

// Track which tabs have been fixed
const fixedTabs = new Set();

// Listen for tab updates
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
    if (changeInfo.status === 'complete') {
        // Auto-apply fixes to new tabs
        applyFixesToTab(tabId);
    }
});

// Listen for messages from content scripts
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === 'terminalFixed') {
        fixedTabs.add(sender.tab.id);
        updateBadge(sender.tab.id, true);
    } else if (request.action === 'getFixStatus') {
        sendResponse({ fixed: fixedTabs.has(sender.tab.id) });
    }
});

// Apply fixes to a specific tab
async function applyFixesToTab(tabId) {
    try {
        await chrome.scripting.executeScript({
            target: { tabId: tabId },
            files: ['content.js']
        });
        console.log(`Terminal fixes applied to tab ${tabId}`);
    } catch (error) {
        console.error(`Failed to apply fixes to tab ${tabId}:`, error);
    }
}

// Update extension badge
function updateBadge(tabId, fixed) {
    chrome.action.setBadgeText({
        text: fixed ? '✓' : '',
        tabId: tabId
    });
    
    chrome.action.setBadgeBackgroundColor({
        color: '#4CAF50',
        tabId: tabId
    });
}

// Handle extension icon click
chrome.action.onClicked.addListener(async (tab) => {
    // Toggle fixes for current tab
    if (fixedTabs.has(tab.id)) {
        // Already fixed, refresh to reset
        chrome.tabs.reload(tab.id);
        fixedTabs.delete(tab.id);
        updateBadge(tab.id, false);
    } else {
        // Apply fixes
        await applyFixesToTab(tab.id);
    }
});

// Clean up when tab is closed
chrome.tabs.onRemoved.addListener((tabId) => {
    fixedTabs.delete(tabId);
});

console.log('Terminal Fix Extension: Background service worker ready');
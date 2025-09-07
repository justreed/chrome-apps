/**
 * Background Service Worker
 * Handles file reading, command execution, and communication with native host
 */

// Registry file path - updated to parent folder location
const REGISTRY_FILE_PATH = 'C:/Users/justi/code/app_register.json';

// Message handlers
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    handleMessage(request, sendResponse);
    return true; // Keep channel open for async response
});

async function handleMessage(request, sendResponse) {
    try {
        switch (request.action) {
            case 'loadRegistry':
                await handleLoadRegistry(request, sendResponse);
                break;
                
            case 'executeCommand':
                await handleExecuteCommand(request, sendResponse);
                break;
                
            case 'checkPort':
                await handleCheckPort(request, sendResponse);
                break;
                
            default:
                sendResponse({ error: `Unknown action: ${request.action}` });
        }
    } catch (error) {
        console.error('Background script error:', error);
        sendResponse({ error: error.message });
    }
}

/**
 * Load registry file
 */
async function handleLoadRegistry(request, sendResponse) {
    try {
        // Try different methods to read the file
        const data = await readLocalFile(request.filePath || REGISTRY_FILE_PATH);
        sendResponse({ data: data });
    } catch (error) {
        console.error('Failed to load registry:', error);
        
        // Return a default structure if file doesn't exist
        const defaultRegistry = {
            applications: {},
            port_registry: {},
            metadata: {
                last_updated: new Date().toISOString(),
                version: '1.0.0'
            }
        };
        
        sendResponse({ 
            data: defaultRegistry,
            error: 'File not found, using default structure'
        });
    }
}

/**
 * Read local file using fetch or XMLHttpRequest
 */
async function readLocalFile(filePath) {
    // Convert Windows path to file:// URL
    const fileUrl = 'file:///' + filePath.replace(/\\/g, '/');
    
    try {
        // Method 1: Try fetch (might work with proper permissions)
        const response = await fetch(fileUrl);
        if (response.ok) {
            const text = await response.text();
            return JSON.parse(text);
        }
    } catch (fetchError) {
        console.log('Fetch failed, trying XMLHttpRequest:', fetchError);
        
        // Method 2: Try XMLHttpRequest
        return new Promise((resolve, reject) => {
            const xhr = new XMLHttpRequest();
            xhr.open('GET', fileUrl, true);
            xhr.onload = function() {
                if (xhr.status === 200 || xhr.status === 0) {
                    try {
                        const data = JSON.parse(xhr.responseText);
                        resolve(data);
                    } catch (parseError) {
                        reject(parseError);
                    }
                } else {
                    reject(new Error(`Failed to load file: ${xhr.status}`));
                }
            };
            xhr.onerror = function() {
                reject(new Error('Failed to read file'));
            };
            xhr.send();
        });
    }
}

/**
 * Execute command (simplified version without native host)
 */
async function handleExecuteCommand(request, sendResponse) {
    const { command, appId, commandType } = request;
    
    try {
        // For now, we'll simulate command execution
        // In a real implementation, this would use native messaging
        console.log(`Would execute: ${command} for ${appId} (${commandType})`);
        
        // Simulate different responses based on command type
        let output = '';
        let success = true;
        
        if (commandType === 'status') {
            // Simulate status check
            output = Math.random() > 0.5 ? 'Running' : 'Stopped';
        } else if (commandType === 'logs') {
            // Simulate logs
            output = `[${new Date().toISOString()}] Application ${appId} is running\n`;
            output += `[${new Date().toISOString()}] Processing requests...\n`;
            output += `[${new Date().toISOString()}] Memory usage: ${Math.floor(Math.random() * 100)}MB`;
        } else {
            output = `Command '${commandType}' executed successfully`;
        }
        
        sendResponse({ 
            success: success,
            output: output,
            exitCode: 0
        });
    } catch (error) {
        sendResponse({ 
            error: error.message,
            success: false
        });
    }
}

/**
 * Check if port is open
 */
async function handleCheckPort(request, sendResponse) {
    const { port } = request;
    
    try {
        // Try to fetch from localhost on the specified port
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 2000);
        
        const response = await fetch(`http://localhost:${port}`, {
            method: 'HEAD',
            mode: 'no-cors',
            signal: controller.signal
        }).catch(() => null);
        
        clearTimeout(timeoutId);
        
        // If we get any response (even CORS error), port is likely open
        sendResponse({ isOpen: response !== null });
    } catch (error) {
        sendResponse({ isOpen: false });
    }
}

/**
 * Handle native messaging (if implemented)
 */
chrome.runtime.onMessageExternal.addListener(
    (request, sender, sendResponse) => {
        // Handle messages from native host
        console.log('Message from native host:', request);
        sendResponse({ received: true });
    }
);

/**
 * Handle extension installation
 */
chrome.runtime.onInstalled.addListener((details) => {
    if (details.reason === 'install') {
        console.log('Extension installed');
        
        // Set default settings
        chrome.storage.local.set({
            settings: {
                refreshInterval: 5000,
                enableNotifications: true,
                theme: 'light'
            }
        });
    } else if (details.reason === 'update') {
        console.log('Extension updated');
    }
});

/**
 * Setup Side Panel behavior
 */
chrome.runtime.onInstalled.addListener(() => {
    // Allow users to open the side panel by clicking on the action toolbar icon
    chrome.sidePanel
        .setPanelBehavior({ openPanelOnActionClick: true })
        .catch((error) => console.error('Failed to set panel behavior:', error));
});

/**
 * Handle extension icon click for side panel
 * Note: This won't fire when popup is defined, but we keep it for flexibility
 */
chrome.action.onClicked.addListener((tab) => {
    // Open the side panel when action icon is clicked
    chrome.sidePanel.open({ windowId: tab.windowId })
        .catch((error) => console.error('Failed to open side panel:', error));
});

/**
 * Periodic status check (optional)
 */
let statusCheckInterval = null;

function startPeriodicStatusCheck() {
    if (statusCheckInterval) {
        clearInterval(statusCheckInterval);
    }
    
    statusCheckInterval = setInterval(async () => {
        // Could check app statuses and update badge
        const apps = await getStoredApps();
        const runningCount = apps.filter(app => app.status === 'running').length;
        
        // Update extension badge
        if (runningCount > 0) {
            chrome.action.setBadgeText({ text: runningCount.toString() });
            chrome.action.setBadgeBackgroundColor({ color: '#4caf50' });
        } else {
            chrome.action.setBadgeText({ text: '' });
        }
    }, 30000); // Check every 30 seconds
}

async function getStoredApps() {
    // Get apps from storage
    const result = await chrome.storage.local.get('apps');
    return result.apps || [];
}

// Error handling
self.addEventListener('error', (event) => {
    console.error('Background script error:', event.error);
});

self.addEventListener('unhandledrejection', (event) => {
    console.error('Unhandled promise rejection:', event.reason);
});

console.log('Background service worker loaded');
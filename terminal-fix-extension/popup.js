/**
 * Popup script for Terminal Fix Extension
 */

document.addEventListener('DOMContentLoaded', async () => {
    // Get current tab
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    
    // Update status
    updateStatus(tab.id);
    
    // Apply fix button
    document.getElementById('apply-fix').addEventListener('click', async () => {
        await applyFixes(tab.id);
    });
    
    // Test width button
    document.getElementById('test-width').addEventListener('click', () => {
        testWidth();
    });
    
    // Refresh tab button
    document.getElementById('refresh-tab').addEventListener('click', () => {
        chrome.tabs.reload(tab.id);
        window.close();
    });
    
    // Width/height inputs
    document.getElementById('width-input').addEventListener('change', (e) => {
        saveConfig('width', parseInt(e.target.value));
    });
    
    document.getElementById('height-input').addEventListener('change', (e) => {
        saveConfig('height', parseInt(e.target.value));
    });
    
    // Load saved config
    loadConfig();
});

async function updateStatus(tabId) {
    try {
        // Query the content script for status
        const response = await chrome.tabs.sendMessage(tabId, { action: 'getStatus' });
        
        if (response && response.fixed) {
            document.getElementById('status').textContent = 'Applied ✓';
            document.getElementById('status').className = 'status-value fixed';
            document.getElementById('width').textContent = response.width + ' chars';
            document.getElementById('height').textContent = response.height + ' lines';
        } else {
            document.getElementById('status').textContent = 'Not Applied';
            document.getElementById('status').className = 'status-value not-fixed';
        }
    } catch (error) {
        // Content script not injected yet
        document.getElementById('status').textContent = 'Not Injected';
        document.getElementById('status').className = 'status-value not-fixed';
    }
}

async function applyFixes(tabId) {
    try {
        // Update button state
        const button = document.getElementById('apply-fix');
        button.textContent = 'Applying...';
        button.disabled = true;
        
        // Get config values
        const width = parseInt(document.getElementById('width-input').value);
        const height = parseInt(document.getElementById('height-input').value);
        
        // Inject the content script
        await chrome.scripting.executeScript({
            target: { tabId: tabId },
            func: injectFixes,
            args: [width, height]
        });
        
        // Update status
        setTimeout(() => {
            updateStatus(tabId);
            button.textContent = 'Applied Successfully!';
            button.style.background = '#4CAF50';
            
            setTimeout(() => {
                button.textContent = 'Apply Terminal Fixes';
                button.disabled = false;
                button.style.background = '';
            }, 2000);
        }, 500);
        
    } catch (error) {
        console.error('Failed to apply fixes:', error);
        const button = document.getElementById('apply-fix');
        button.textContent = 'Failed - Try Refresh';
        button.style.background = '#FF5252';
        button.disabled = false;
    }
}

// Function to inject into the page
function injectFixes(width, height) {
    // This function runs in the page context
    const CONFIG = {
        SIDEBAR_WIDTH: width || 65,
        SIDEBAR_HEIGHT: height || 51
    };
    
    console.log('[Terminal Fix] Applying fixes with size:', CONFIG.SIDEBAR_WIDTH + 'x' + CONFIG.SIDEBAR_HEIGHT);
    
    // Find and fix terminals
    const terminals = [];
    
    if (window.term) terminals.push(window.term);
    if (window.terminal) terminals.push(window.terminal);
    
    document.querySelectorAll('.xterm, .terminal').forEach(el => {
        if (el._xterm) terminals.push(el._xterm);
        if (el.terminal) terminals.push(el.terminal);
    });
    
    terminals.forEach(term => {
        // Force size
        if (term.resize) {
            term.resize(CONFIG.SIDEBAR_WIDTH, CONFIG.SIDEBAR_HEIGHT);
        }
        
        // Override write
        if (term.write) {
            const original = term.write.bind(term);
            term.write = function(data) {
                if (typeof data === 'string') {
                    // Fix spinners
                    if (data.includes('Incanting') || data.match(/^[\s]*[✶✻✽●*✢·]/)) {
                        data = '\r\x1b[K' + data.trim();
                    }
                    // Fix excessive newlines
                    data = data.replace(/\n{3,}/g, '\n\n');
                }
                return original(data);
            };
        }
        
        // Send size commands
        if (term.write) {
            term.write(`export COLUMNS=${CONFIG.SIDEBAR_WIDTH}\r`);
            term.write(`export LINES=${CONFIG.SIDEBAR_HEIGHT}\r`);
            term.write(`stty cols ${CONFIG.SIDEBAR_WIDTH} rows ${CONFIG.SIDEBAR_HEIGHT} 2>/dev/null\r`);
            term.write(`clear\r`);
        }
    });
    
    // Inject CSS
    if (!document.getElementById('terminal-fix-css')) {
        const style = document.createElement('style');
        style.id = 'terminal-fix-css';
        style.textContent = `
            .xterm, .terminal {
                max-width: ${CONFIG.SIDEBAR_WIDTH}ch !important;
            }
            .xterm-viewport {
                max-width: ${CONFIG.SIDEBAR_WIDTH}ch !important;
                overflow-x: hidden !important;
            }
        `;
        document.head.appendChild(style);
    }
    
    console.log('[Terminal Fix] Applied to', terminals.length, 'terminal(s)');
    
    // Send status back
    chrome.runtime.sendMessage({ 
        action: 'terminalFixed',
        count: terminals.length
    });
}

function testWidth() {
    const output = document.getElementById('test-output');
    const width = parseInt(document.getElementById('width-input').value);
    
    output.style.display = 'block';
    output.innerHTML = '';
    
    // Create test lines
    const lines = [
        '65 Character Width Test:',
        '|' + '='.repeat(width - 2) + '|',
        '|' + ' '.repeat(Math.floor((width - 20) / 2)) + '← ' + width + ' chars →' + ' '.repeat(Math.ceil((width - 20) / 2)) + '|',
        '|' + '1234567890'.repeat(Math.floor(width / 10)).substring(0, width - 2) + '|',
        '|' + '='.repeat(width - 2) + '|'
    ];
    
    lines.forEach(line => {
        const div = document.createElement('div');
        div.className = 'test-line';
        div.textContent = line.substring(0, width);
        output.appendChild(div);
    });
}

async function saveConfig(key, value) {
    const config = await chrome.storage.local.get('terminalConfig') || {};
    if (!config.terminalConfig) config.terminalConfig = {};
    config.terminalConfig[key] = value;
    await chrome.storage.local.set(config);
}

async function loadConfig() {
    const result = await chrome.storage.local.get('terminalConfig');
    if (result.terminalConfig) {
        if (result.terminalConfig.width) {
            document.getElementById('width-input').value = result.terminalConfig.width;
        }
        if (result.terminalConfig.height) {
            document.getElementById('height-input').value = result.terminalConfig.height;
        }
    }
}
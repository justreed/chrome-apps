/**
 * Terminal Fix Content Script
 * Automatically fixes terminal width and display issues
 */

(function() {
    'use strict';
    
    // Configuration
    const CONFIG = {
        SIDEBAR_WIDTH: 65,
        SIDEBAR_HEIGHT: 51,
        AUTO_FIX: true,
        DEBUG: true
    };

    let terminalFixed = false;
    let lastOutputTime = 0;
    let spinnerBuffer = [];

    function log(...args) {
        if (CONFIG.DEBUG) {
            console.log('[Terminal Fix]', ...args);
        }
    }

    // Main fix function
    function applyTerminalFixes() {
        if (terminalFixed) return;
        
        log('Searching for terminal instances...');
        
        // Find xterm.js terminals
        const terminals = findTerminals();
        
        if (terminals.length > 0) {
            log(`Found ${terminals.length} terminal(s)`);
            terminals.forEach((term, index) => {
                fixTerminal(term, index);
            });
            terminalFixed = true;
            injectCSS();
            interceptWebSocket();
        } else {
            // Retry after a delay
            setTimeout(applyTerminalFixes, 1000);
        }
    }

    // Find all terminal instances
    function findTerminals() {
        const terminals = [];
        
        // Check global variables
        if (window.term) terminals.push(window.term);
        if (window.terminal) terminals.push(window.terminal);
        
        // Check for xterm instances
        if (window.Terminal) {
            if (window.Terminal._instances) {
                terminals.push(...window.Terminal._instances);
            }
        }
        
        // Check DOM elements
        document.querySelectorAll('.xterm, .terminal, [class*="terminal"]').forEach(el => {
            if (el._xterm) terminals.push(el._xterm);
            if (el.terminal) terminals.push(el.terminal);
        });
        
        // Remove duplicates
        return [...new Set(terminals)];
    }

    // Fix individual terminal
    function fixTerminal(term, index) {
        log(`Fixing terminal ${index + 1}...`);
        
        // 1. Force size
        if (term.resize) {
            term.resize(CONFIG.SIDEBAR_WIDTH, CONFIG.SIDEBAR_HEIGHT);
            log(`Resized to ${CONFIG.SIDEBAR_WIDTH}x${CONFIG.SIDEBAR_HEIGHT}`);
        }
        
        // 2. Override write method
        if (term.write) {
            const originalWrite = term.write.bind(term);
            term.write = function(data) {
                data = processTerminalData(data);
                return originalWrite(data);
            };
            log('Write method patched');
        }
        
        // 3. Set options
        if (term.options) {
            term.options.cols = CONFIG.SIDEBAR_WIDTH;
            term.options.rows = CONFIG.SIDEBAR_HEIGHT;
            term.options.convertEol = true;
            term.options.cursorBlink = true;
        }
        
        // 4. Send size commands
        setTimeout(() => {
            if (term.write) {
                term.write(`\x1b[?25h`); // Show cursor
                term.write(`export COLUMNS=${CONFIG.SIDEBAR_WIDTH}\r`);
                term.write(`export LINES=${CONFIG.SIDEBAR_HEIGHT}\r`);
                term.write(`stty cols ${CONFIG.SIDEBAR_WIDTH} rows ${CONFIG.SIDEBAR_HEIGHT} 2>/dev/null\r`);
                term.write(`clear\r`);
                log('Size commands sent');
            }
        }, 500);
    }

    // Process terminal data to fix issues
    function processTerminalData(data) {
        if (typeof data !== 'string') return data;
        
        const now = Date.now();
        const timeSinceLastOutput = now - lastOutputTime;
        lastOutputTime = now;
        
        // Detect spinner updates
        if (isSpinnerUpdate(data, timeSinceLastOutput)) {
            data = fixSpinner(data);
        }
        
        // Fix carriage returns
        data = fixCarriageReturns(data);
        
        // Enforce width
        data = enforceWidth(data);
        
        // Fix excessive newlines
        data = data.replace(/\n{4,}/g, '\n\n\n');
        
        return data;
    }

    // Check if this is a spinner update
    function isSpinnerUpdate(data, timeDiff) {
        // Spinner patterns
        const spinnerChars = ['✶', '✻', '✽', '●', '*', '✢', '·', '✼', '◐', '◓', '◑', '◒'];
        const spinnerWords = ['Incanting', 'Thinking', 'Processing', 'Loading'];
        
        // Check for spinner characters
        const hasSpinnerChar = spinnerChars.some(char => data.includes(char));
        const hasSpinnerWord = spinnerWords.some(word => data.includes(word));
        
        // Small, frequent updates are likely spinners
        const isSmallUpdate = data.length < 100;
        const isFrequent = timeDiff < 500; // Less than 500ms since last update
        
        return (hasSpinnerChar || hasSpinnerWord) && isSmallUpdate && isFrequent;
    }

    // Fix spinner animations
    function fixSpinner(data) {
        // Clear previous line and write new data
        return '\r\x1b[2K' + data.trim();
    }

    // Fix carriage return issues
    function fixCarriageReturns(data) {
        // Pattern: \r without \n (overwrite same line)
        if (data.includes('\r') && !data.includes('\n')) {
            // Small updates should overwrite
            if (data.length < 100) {
                return '\r\x1b[2K' + data;
            }
        }
        
        // Fix Windows line endings
        data = data.replace(/\r\n/g, '\n');
        
        return data;
    }

    // Enforce terminal width
    function enforceWidth(data) {
        const lines = data.split('\n');
        const processed = [];
        
        for (let line of lines) {
            // Strip ANSI codes for length calculation
            const plainText = line.replace(/\x1b\[[0-9;]*[a-zA-Z]/g, '');
            
            if (plainText.length > CONFIG.SIDEBAR_WIDTH) {
                // Wrap long lines
                const wrapped = wrapText(line, CONFIG.SIDEBAR_WIDTH);
                processed.push(...wrapped);
            } else {
                processed.push(line);
            }
        }
        
        return processed.join('\n');
    }

    // Wrap text preserving ANSI codes
    function wrapText(text, width) {
        const lines = [];
        let currentLine = '';
        let currentLength = 0;
        let i = 0;
        
        while (i < text.length) {
            // Handle ANSI escape sequences
            if (text[i] === '\x1b' && text[i + 1] === '[') {
                let j = i + 2;
                while (j < text.length && !/[a-zA-Z]/.test(text[j])) {
                    j++;
                }
                if (j < text.length) {
                    currentLine += text.substring(i, j + 1);
                    i = j + 1;
                    continue;
                }
            }
            
            // Regular character
            currentLine += text[i];
            currentLength++;
            
            // Wrap at width
            if (currentLength >= width) {
                lines.push(currentLine);
                currentLine = '';
                currentLength = 0;
            }
            
            i++;
        }
        
        if (currentLine) {
            lines.push(currentLine);
        }
        
        return lines;
    }

    // Intercept WebSocket for better control
    function interceptWebSocket() {
        const OriginalWebSocket = window.WebSocket;
        
        window.WebSocket = function(...args) {
            const ws = new OriginalWebSocket(...args);
            
            // Intercept send
            const originalSend = ws.send.bind(ws);
            ws.send = function(data) {
                // Inject size info
                if (typeof data === 'string') {
                    try {
                        const msg = JSON.parse(data);
                        if (msg.type === 'resize' || msg.type === 'init') {
                            msg.cols = CONFIG.SIDEBAR_WIDTH;
                            msg.rows = CONFIG.SIDEBAR_HEIGHT;
                            data = JSON.stringify(msg);
                            log('Forced size in WebSocket message');
                        }
                    } catch (e) {
                        // Not JSON
                    }
                }
                return originalSend(data);
            };
            
            // Intercept receive
            ws.addEventListener('message', function(event) {
                // Track output for spinner detection
                if (event.data && typeof event.data === 'string') {
                    const size = event.data.length;
                    spinnerBuffer.push({ size, time: Date.now() });
                    
                    // Keep only recent entries
                    const cutoff = Date.now() - 1000;
                    spinnerBuffer = spinnerBuffer.filter(entry => entry.time > cutoff);
                    
                    // Many small updates = spinner
                    if (spinnerBuffer.length > 5 && spinnerBuffer.every(e => e.size < 100)) {
                        log('Spinner pattern detected in WebSocket');
                    }
                }
            });
            
            return ws;
        };
        
        // Preserve prototype
        window.WebSocket.prototype = OriginalWebSocket.prototype;
        
        log('WebSocket intercepted');
    }

    // Inject CSS for width control
    function injectCSS() {
        if (document.getElementById('terminal-fix-styles')) return;
        
        const style = document.createElement('style');
        style.id = 'terminal-fix-styles';
        style.textContent = `
            /* Force terminal width */
            .xterm,
            .terminal,
            [class*="terminal"] {
                max-width: ${CONFIG.SIDEBAR_WIDTH}ch !important;
                font-family: 'Cascadia Code', 'Consolas', 'Monaco', monospace !important;
            }
            
            .xterm-viewport,
            .terminal-viewport {
                max-width: ${CONFIG.SIDEBAR_WIDTH}ch !important;
                overflow-x: hidden !important;
            }
            
            .xterm-screen,
            .terminal-screen {
                max-width: ${CONFIG.SIDEBAR_WIDTH}ch !important;
            }
            
            /* Hide horizontal scrollbar */
            .xterm-viewport::-webkit-scrollbar-x,
            .terminal-viewport::-webkit-scrollbar-x {
                display: none !important;
            }
            
            /* Terminal container */
            .terminal-container,
            [class*="terminal-container"] {
                max-width: ${CONFIG.SIDEBAR_WIDTH}ch !important;
                overflow: hidden !important;
            }
            
            /* Fix line height for better display */
            .xterm-rows > div {
                line-height: 1.2 !important;
            }
        `;
        
        document.head.appendChild(style);
        log('CSS injected');
    }

    // Monitor DOM for new terminals
    function setupMutationObserver() {
        const observer = new MutationObserver((mutations) => {
            // Check if terminal elements were added
            for (const mutation of mutations) {
                for (const node of mutation.addedNodes) {
                    if (node.nodeType === 1) { // Element node
                        const className = node.className || '';
                        if (className.includes('term') || className.includes('Term')) {
                            log('New terminal element detected');
                            setTimeout(applyTerminalFixes, 100);
                            break;
                        }
                    }
                }
            }
        });
        
        observer.observe(document.body, {
            childList: true,
            subtree: true
        });
        
        log('Mutation observer setup');
    }

    // Initialize
    function init() {
        log('Initializing terminal fixes...');
        
        // Apply fixes
        applyTerminalFixes();
        
        // Setup monitoring
        setupMutationObserver();
        
        // Re-check periodically
        setInterval(() => {
            if (!terminalFixed) {
                applyTerminalFixes();
            }
        }, 2000);
        
        // Listen for messages from popup
        chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
            if (request.action === 'applyFixes') {
                terminalFixed = false;
                applyTerminalFixes();
                sendResponse({ success: true });
            } else if (request.action === 'getStatus') {
                sendResponse({ 
                    fixed: terminalFixed,
                    width: CONFIG.SIDEBAR_WIDTH,
                    height: CONFIG.SIDEBAR_HEIGHT
                });
            }
        });
    }

    // Start when DOM is ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

})();
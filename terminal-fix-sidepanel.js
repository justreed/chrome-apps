/**
 * Terminal Fix for Chrome Sidebar
 * Fixes carriage return/line feed issues and enforces 65-character width
 */

class TerminalFix {
    constructor() {
        this.SIDEBAR_WIDTH = 65;
        this.SIDEBAR_HEIGHT = 51;
        this.cursorX = 0;
        this.cursorY = 0;
        this.lastLine = '';
        this.isSpinnerActive = false;
        
        this.init();
    }

    init() {
        // Intercept WebSocket messages if possible
        this.interceptWebSocket();
        
        // Override console methods for debugging
        this.setupDebugLogging();
    }

    /**
     * Intercept WebSocket to fix terminal output
     */
    interceptWebSocket() {
        const originalSend = WebSocket.prototype.send;
        const self = this;

        // Override WebSocket send to enforce width
        WebSocket.prototype.send = function(data) {
            // Add terminal size info to messages
            if (typeof data === 'string') {
                try {
                    const msg = JSON.parse(data);
                    
                    // Enforce terminal size
                    if (msg.type === 'resize' || msg.type === 'init') {
                        msg.cols = self.SIDEBAR_WIDTH;
                        msg.rows = self.SIDEBAR_HEIGHT;
                        data = JSON.stringify(msg);
                    }
                    
                    // Set environment for width
                    if (msg.type === 'input') {
                        // Inject width setting commands
                        if (msg.data === '\r' || msg.data === '\n') {
                            // Before executing command, set width
                            this.send(JSON.stringify({
                                type: 'input',
                                data: `export COLUMNS=${self.SIDEBAR_WIDTH}\r`
                            }));
                        }
                    }
                } catch (e) {
                    // Not JSON, pass through
                }
            }
            
            return originalSend.call(this, data);
        };

        // Intercept incoming messages
        const originalAddEventListener = WebSocket.prototype.addEventListener;
        WebSocket.prototype.addEventListener = function(type, listener) {
            if (type === 'message') {
                const wrappedListener = function(event) {
                    // Process the message before passing to original listener
                    const processedEvent = self.processIncomingMessage(event);
                    listener.call(this, processedEvent);
                };
                return originalAddEventListener.call(this, type, wrappedListener);
            }
            return originalAddEventListener.call(this, type, listener);
        };
    }

    /**
     * Process incoming terminal data to fix display issues
     */
    processIncomingMessage(event) {
        if (typeof event.data === 'string') {
            let data = event.data;
            
            // Fix carriage return without line feed issues
            data = this.fixCarriageReturns(data);
            
            // Fix spinner animations
            data = this.fixSpinnerAnimations(data);
            
            // Enforce width limits
            data = this.enforceWidth(data);
            
            // Create new event with processed data
            return new MessageEvent('message', {
                data: data,
                origin: event.origin,
                lastEventId: event.lastEventId,
                source: event.source,
                ports: event.ports
            });
        }
        return event;
    }

    /**
     * Fix carriage return handling
     */
    fixCarriageReturns(data) {
        // Detect spinner patterns (single character updates)
        const spinnerPatterns = ['✶', '✻', '✽', '●', '*', '✢', '·', '✼', '◐', '◓', '◑', '◒'];
        
        // Check if this is a spinner update
        let isSpinner = false;
        for (const pattern of spinnerPatterns) {
            if (data.includes(pattern) && data.includes('Incanting')) {
                isSpinner = true;
                break;
            }
        }
        
        if (isSpinner) {
            // For spinner updates, use \r to overwrite the line
            // Add ANSI escape sequence to clear line first
            return '\x1b[2K\r' + data.trim();
        }
        
        // Fix bare carriage returns - add line feed if needed
        if (data.includes('\r') && !data.includes('\n')) {
            // Check if this is meant to overwrite (like progress indicators)
            if (data.length < 100 && !data.endsWith('\r')) {
                // Likely a progress update, keep as-is
                return '\x1b[2K\r' + data;
            }
        }
        
        // Fix multiple consecutive line feeds
        data = data.replace(/\n{3,}/g, '\n\n');
        
        return data;
    }

    /**
     * Fix spinner animations to prevent multiple lines
     */
    fixSpinnerAnimations(data) {
        // Detect and fix Claude's spinner animations
        if (data.includes('Incanting…') || data.includes('Thinking…') || data.includes('Processing…')) {
            // Clear the line and rewrite
            return '\x1b[1A\x1b[2K' + data;
        }
        
        // Fix progress indicators
        if (data.match(/^\s*[✶✻✽●*✢·✼◐◓◑◒]\s+/)) {
            return '\x1b[1A\x1b[2K' + data;
        }
        
        return data;
    }

    /**
     * Enforce terminal width
     */
    enforceWidth(data) {
        const lines = data.split('\n');
        const processedLines = [];
        
        for (let line of lines) {
            // Remove ANSI escape sequences for length calculation
            const plainText = line.replace(/\x1b\[[0-9;]*[a-zA-Z]/g, '');
            
            if (plainText.length > this.SIDEBAR_WIDTH) {
                // Wrap long lines
                const wrapped = this.wrapLine(line, this.SIDEBAR_WIDTH);
                processedLines.push(...wrapped);
            } else {
                processedLines.push(line);
            }
        }
        
        return processedLines.join('\n');
    }

    /**
     * Wrap a line to specified width
     */
    wrapLine(line, width) {
        const wrapped = [];
        let currentLine = '';
        let currentLength = 0;
        let i = 0;
        
        while (i < line.length) {
            // Check for ANSI escape sequence
            if (line[i] === '\x1b' && line[i + 1] === '[') {
                // Find the end of the escape sequence
                let j = i + 2;
                while (j < line.length && !/[a-zA-Z]/.test(line[j])) {
                    j++;
                }
                if (j < line.length) {
                    // Include the entire escape sequence without counting it
                    currentLine += line.substring(i, j + 1);
                    i = j + 1;
                    continue;
                }
            }
            
            // Regular character
            currentLine += line[i];
            currentLength++;
            
            if (currentLength >= width) {
                wrapped.push(currentLine);
                currentLine = '';
                currentLength = 0;
            }
            
            i++;
        }
        
        if (currentLine) {
            wrapped.push(currentLine);
        }
        
        return wrapped.length > 0 ? wrapped : [''];
    }

    /**
     * Setup debug logging
     */
    setupDebugLogging() {
        // Log all terminal output for debugging
        const self = this;
        const originalConsoleLog = console.log;
        
        console.log = function(...args) {
            // Check if this is terminal output
            const message = args[0];
            if (typeof message === 'string' && message.includes('Received output:')) {
                const bytes = parseInt(message.match(/(\d+) bytes/)?.[1] || '0');
                
                // Track small updates (likely spinner updates)
                if (bytes < 50) {
                    self.logSpinnerIssue(bytes);
                }
            }
            
            return originalConsoleLog.apply(console, args);
        };
    }

    /**
     * Log spinner issues for debugging
     */
    logSpinnerIssue(bytes) {
        if (!this.spinnerLog) {
            this.spinnerLog = [];
        }
        
        this.spinnerLog.push({
            bytes: bytes,
            timestamp: Date.now()
        });
        
        // If we get many small updates in quick succession, it's a spinner
        const recentUpdates = this.spinnerLog.filter(
            log => Date.now() - log.timestamp < 1000
        );
        
        if (recentUpdates.length > 3) {
            console.warn('Spinner animation detected - applying fix');
            this.isSpinnerActive = true;
            
            // Clear after animation stops
            setTimeout(() => {
                this.isSpinnerActive = false;
                this.spinnerLog = [];
            }, 2000);
        }
    }

    /**
     * Inject CSS to enforce terminal width
     */
    injectCSS() {
        const style = document.createElement('style');
        style.textContent = `
            /* Force terminal to 65 character width */
            .xterm {
                max-width: ${this.SIDEBAR_WIDTH}ch !important;
                font-family: 'Cascadia Code', 'Consolas', monospace !important;
                font-size: 13px !important;
            }
            
            .xterm-viewport {
                max-width: ${this.SIDEBAR_WIDTH}ch !important;
                overflow-x: hidden !important;
            }
            
            .xterm-screen {
                max-width: ${this.SIDEBAR_WIDTH}ch !important;
            }
            
            /* Hide horizontal scrollbar */
            .xterm-viewport::-webkit-scrollbar-x {
                display: none !important;
            }
            
            /* Ensure terminal container fits sidebar */
            .terminal-container {
                width: 100% !important;
                max-width: ${this.SIDEBAR_WIDTH}ch !important;
                overflow: hidden !important;
            }
        `;
        document.head.appendChild(style);
    }

    /**
     * Apply fix to existing terminal
     */
    applyToTerminal(terminal) {
        // Set terminal size
        terminal.resize(this.SIDEBAR_WIDTH, this.SIDEBAR_HEIGHT);
        
        // Override write method to process output
        const originalWrite = terminal.write.bind(terminal);
        const self = this;
        
        terminal.write = function(data) {
            // Process the data before writing
            data = self.fixCarriageReturns(data);
            data = self.fixSpinnerAnimations(data);
            data = self.enforceWidth(data);
            
            return originalWrite(data);
        };
        
        // Send initial size command
        if (terminal._core && terminal._core.handler) {
            terminal._core.handler._parser.write(`\x1b[8;${this.SIDEBAR_HEIGHT};${this.SIDEBAR_WIDTH}t`);
        }
    }
}

// Auto-initialize when script loads
const terminalFix = new TerminalFix();

// Inject CSS immediately
terminalFix.injectCSS();

// Export for use in other scripts
if (typeof module !== 'undefined' && module.exports) {
    module.exports = TerminalFix;
}
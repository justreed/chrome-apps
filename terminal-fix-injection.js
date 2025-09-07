/**
 * Inject this script into the Chrome terminal extension to fix issues
 * Can be added via Chrome DevTools console or as a content script
 */

(function() {
    'use strict';
    
    console.log('Terminal Fix: Injecting fixes for width and line feed issues...');
    
    // Configuration
    const CONFIG = {
        SIDEBAR_WIDTH: 65,
        SIDEBAR_HEIGHT: 51,
        FIX_SPINNER: true,
        FIX_WIDTH: true,
        FIX_CARRIAGE_RETURN: true
    };

    // Find and fix xterm instances
    function fixXtermInstances() {
        // Look for xterm terminal instances
        if (window.Terminal || window.term) {
            const terminals = [];
            
            // Collect all terminal instances
            if (window.term) terminals.push(window.term);
            if (window.Terminal && window.Terminal._instances) {
                terminals.push(...window.Terminal._instances);
            }
            
            // Find terminals in the DOM
            document.querySelectorAll('.xterm').forEach(element => {
                if (element._xterm) {
                    terminals.push(element._xterm);
                }
            });
            
            console.log(`Terminal Fix: Found ${terminals.length} terminal(s)`);
            
            terminals.forEach((term, index) => {
                console.log(`Terminal Fix: Applying fixes to terminal ${index + 1}`);
                applyTerminalFixes(term);
            });
        }
    }

    // Apply fixes to a terminal instance
    function applyTerminalFixes(term) {
        if (!term || term._fixed) return;
        
        // Mark as fixed to avoid double-processing
        term._fixed = true;
        
        // 1. Force terminal size
        if (CONFIG.FIX_WIDTH) {
            term.resize(CONFIG.SIDEBAR_WIDTH, CONFIG.SIDEBAR_HEIGHT);
            console.log(`Terminal Fix: Resized to ${CONFIG.SIDEBAR_WIDTH}x${CONFIG.SIDEBAR_HEIGHT}`);
        }
        
        // 2. Fix the write method
        const originalWrite = term.write.bind(term);
        term.write = function(data) {
            if (typeof data === 'string') {
                // Fix carriage return issues
                if (CONFIG.FIX_CARRIAGE_RETURN) {
                    data = fixCarriageReturns(data);
                }
                
                // Fix spinner animations
                if (CONFIG.FIX_SPINNER) {
                    data = fixSpinnerAnimations(data);
                }
                
                // Enforce width
                if (CONFIG.FIX_WIDTH) {
                    data = enforceWidth(data);
                }
            }
            
            return originalWrite(data);
        };
        
        // 3. Fix terminal options
        if (term.options) {
            term.options.cols = CONFIG.SIDEBAR_WIDTH;
            term.options.rows = CONFIG.SIDEBAR_HEIGHT;
            term.options.convertEol = true;
            term.options.scrollback = 1000;
        }
        
        // 4. Send environment commands
        sendSizeCommands(term);
    }

    // Fix carriage return handling
    function fixCarriageReturns(data) {
        // Detect spinner/progress patterns
        const progressPatterns = [
            /^[\s\r\n]*[✶✻✽●*✢·✼◐◓◑◒⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏]\s+.*?…/,
            /Incanting…/,
            /Thinking…/,
            /Processing…/
        ];
        
        let isProgress = progressPatterns.some(pattern => 
            typeof pattern === 'string' ? data.includes(pattern) : pattern.test(data)
        );
        
        if (isProgress) {
            // For progress updates, clear the line and rewrite
            // Use ANSI escape codes to move cursor up and clear line
            return '\x1b[1A\x1b[2K\r' + data.trim();
        }
        
        // Fix standalone carriage returns
        if (data.includes('\r') && !data.includes('\n')) {
            // Check if it's meant to overwrite (short updates)
            if (data.length < 80) {
                return '\x1b[2K\r' + data;
            }
        }
        
        // Remove excessive line breaks
        data = data.replace(/\n{3,}/g, '\n\n');
        
        return data;
    }

    // Fix spinner animations
    function fixSpinnerAnimations(data) {
        // Track last output to detect repeating patterns
        if (!window._lastOutput) window._lastOutput = '';
        
        // Check if this looks like a spinner update
        const spinnerChars = '✶✻✽●*✢·✼◐◓◑◒⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏';
        const hasSpinner = data.split('').some(char => spinnerChars.includes(char));
        
        if (hasSpinner && data.length < 100) {
            // Check if content is similar to last output
            const similarity = calculateSimilarity(window._lastOutput, data);
            
            if (similarity > 0.7) {
                // This is likely a spinner update - overwrite previous line
                window._lastOutput = data;
                return '\r\x1b[K' + data;
            }
        }
        
        window._lastOutput = data;
        return data;
    }

    // Calculate string similarity
    function calculateSimilarity(str1, str2) {
        if (!str1 || !str2) return 0;
        const longer = str1.length > str2.length ? str1 : str2;
        const shorter = str1.length > str2.length ? str2 : str1;
        
        if (longer.length === 0) return 1.0;
        
        const editDistance = getEditDistance(longer, shorter);
        return (longer.length - editDistance) / longer.length;
    }

    // Calculate edit distance between strings
    function getEditDistance(str1, str2) {
        const matrix = [];
        
        for (let i = 0; i <= str2.length; i++) {
            matrix[i] = [i];
        }
        
        for (let j = 0; j <= str1.length; j++) {
            matrix[0][j] = j;
        }
        
        for (let i = 1; i <= str2.length; i++) {
            for (let j = 1; j <= str1.length; j++) {
                if (str2.charAt(i - 1) === str1.charAt(j - 1)) {
                    matrix[i][j] = matrix[i - 1][j - 1];
                } else {
                    matrix[i][j] = Math.min(
                        matrix[i - 1][j - 1] + 1,
                        matrix[i][j - 1] + 1,
                        matrix[i - 1][j] + 1
                    );
                }
            }
        }
        
        return matrix[str2.length][str1.length];
    }

    // Enforce terminal width
    function enforceWidth(data) {
        const lines = data.split('\n');
        const processed = [];
        
        for (let line of lines) {
            // Remove ANSI codes for length check
            const plain = line.replace(/\x1b\[[0-9;]*[a-zA-Z]/g, '');
            
            if (plain.length > CONFIG.SIDEBAR_WIDTH) {
                // Wrap the line
                const wrapped = wrapLine(line, CONFIG.SIDEBAR_WIDTH);
                processed.push(...wrapped);
            } else {
                processed.push(line);
            }
        }
        
        return processed.join('\n');
    }

    // Wrap line to width
    function wrapLine(line, width) {
        const result = [];
        let current = '';
        let length = 0;
        let i = 0;
        
        while (i < line.length) {
            // Handle ANSI escape sequences
            if (line[i] === '\x1b' && line[i + 1] === '[') {
                let j = i + 2;
                while (j < line.length && !/[a-zA-Z]/.test(line[j])) j++;
                if (j < line.length) {
                    current += line.substring(i, j + 1);
                    i = j + 1;
                    continue;
                }
            }
            
            current += line[i];
            length++;
            
            if (length >= width) {
                result.push(current);
                current = '';
                length = 0;
            }
            
            i++;
        }
        
        if (current) result.push(current);
        return result.length ? result : [''];
    }

    // Send terminal size commands
    function sendSizeCommands(term) {
        // Send ANSI escape sequence to set terminal size
        term.write(`\x1b[8;${CONFIG.SIDEBAR_HEIGHT};${CONFIG.SIDEBAR_WIDTH}t`);
        
        // Try to set environment variables
        setTimeout(() => {
            term.write(`export COLUMNS=${CONFIG.SIDEBAR_WIDTH}\r`);
            term.write(`export LINES=${CONFIG.SIDEBAR_HEIGHT}\r`);
            term.write(`stty cols ${CONFIG.SIDEBAR_WIDTH} rows ${CONFIG.SIDEBAR_HEIGHT} 2>/dev/null\r`);
            term.write(`clear\r`);
        }, 100);
    }

    // Inject CSS for terminal width
    function injectCSS() {
        if (document.getElementById('terminal-fix-css')) return;
        
        const style = document.createElement('style');
        style.id = 'terminal-fix-css';
        style.textContent = `
            .xterm {
                max-width: ${CONFIG.SIDEBAR_WIDTH}ch !important;
            }
            .xterm-viewport {
                max-width: ${CONFIG.SIDEBAR_WIDTH}ch !important;
                overflow-x: hidden !important;
            }
            .xterm-screen {
                max-width: ${CONFIG.SIDEBAR_WIDTH}ch !important;
            }
            .terminal-container {
                max-width: ${CONFIG.SIDEBAR_WIDTH}ch !important;
            }
        `;
        document.head.appendChild(style);
    }

    // Monitor for new terminals
    function monitorForTerminals() {
        const observer = new MutationObserver(() => {
            fixXtermInstances();
        });
        
        observer.observe(document.body, {
            childList: true,
            subtree: true
        });
    }

    // Initialize
    function init() {
        console.log('Terminal Fix: Initializing...');
        
        // Inject CSS
        injectCSS();
        
        // Fix existing terminals
        fixXtermInstances();
        
        // Monitor for new terminals
        monitorForTerminals();
        
        // Re-check periodically
        setInterval(fixXtermInstances, 2000);
        
        console.log('Terminal Fix: Ready!');
    }

    // Start after DOM is ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

})();
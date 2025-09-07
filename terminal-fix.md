# Terminal Width Fix for Claude CLI in Chrome Sidebar

## Problem
1. Claude CLI outputs 80+ character wide boxes in a 65-character sidebar
2. Each character typed appears on a new line
3. Terminal is initialized at 65x51 but not respecting the width

## Root Causes
1. **COLUMNS environment variable** not set properly
2. **Terminal emulator** not sending proper size to the CLI
3. **Input buffering** issue causing character-by-character transmission

## Solutions

### 1. Set Terminal Width for Claude CLI

Create a wrapper script that sets the proper terminal width:

**claude-sidebar.bat:**
```batch
@echo off
set COLUMNS=65
set LINES=51
set TERM=dumb
claude %*
```

### 2. Fix for Git Bash / MinGW

**claude-sidebar.sh:**
```bash
#!/bin/bash
export COLUMNS=65
export LINES=51
export TERM=xterm-256color
stty cols 65 rows 51 2>/dev/null
exec claude "$@"
```

### 3. Terminal Configuration in Chrome Extension

If you have access to the terminal extension's code, add these settings:

```javascript
// Terminal initialization
const term = new Terminal({
    cols: 65,
    rows: 51,
    cursorBlink: true,
    theme: {
        background: '#1e1e1e'
    },
    fontFamily: 'Consolas, monospace',
    fontSize: 14,
    convertEol: true,
    scrollback: 1000,
    windowsMode: true  // Important for Windows
});

// Force terminal size
term.resize(65, 51);

// Send size to backend
ws.send(JSON.stringify({
    type: 'resize',
    cols: 65,
    rows: 51
}));

// Handle input with buffering
let inputBuffer = '';
let inputTimer = null;

term.onData((data) => {
    // Buffer input for line-at-a-time transmission
    if (data === '\r' || data === '\n') {
        // Send complete line
        ws.send(JSON.stringify({
            type: 'input',
            data: inputBuffer + data
        }));
        inputBuffer = '';
    } else if (data === '\x7f') {  // Backspace
        if (inputBuffer.length > 0) {
            inputBuffer = inputBuffer.slice(0, -1);
            term.write('\b \b');  // Visual backspace
        }
    } else {
        // Add to buffer and echo locally
        inputBuffer += data;
        term.write(data);
    }
    
    // Clear any pending timer
    clearTimeout(inputTimer);
    
    // Set timer to send after 100ms of no typing
    inputTimer = setTimeout(() => {
        if (inputBuffer) {
            ws.send(JSON.stringify({
                type: 'input',
                data: inputBuffer
            }));
            inputBuffer = '';
        }
    }, 100);
});
```

### 4. Environment Variable Fix

Set these before launching Claude:

**Windows (Command Prompt):**
```batch
set COLUMNS=65
set LINES=51
set CLAUDE_TERMINAL_WIDTH=65
claude
```

**Windows (PowerShell):**
```powershell
$env:COLUMNS = 65
$env:LINES = 51
$env:CLAUDE_TERMINAL_WIDTH = 65
claude
```

**Git Bash:**
```bash
export COLUMNS=65
export LINES=51
export CLAUDE_TERMINAL_WIDTH=65
claude
```

### 5. Claude CLI Direct Fix

Run Claude with explicit width setting:
```bash
# Force terminal width
stty cols 65 2>/dev/null
claude --terminal-width 65
```

Or create an alias:
```bash
alias claude-sidebar='COLUMNS=65 LINES=51 claude'
```

### 6. CSS Fix for Display

If the terminal display is still wrong, add CSS:

```css
.terminal-container {
    width: 65ch !important;  /* 65 characters width */
    max-width: 65ch !important;
    overflow-x: hidden;
    font-family: 'Cascadia Code', 'Consolas', monospace;
    font-size: 14px;
    line-height: 1.2;
}

.xterm-screen {
    width: 65ch !important;
}

.xterm-viewport {
    overflow-x: hidden !important;
}
```

## Testing

1. Check terminal width:
```bash
echo $COLUMNS
tput cols
stty size
```

2. Test Claude with width:
```bash
COLUMNS=65 claude
```

3. Verify no line wrapping at 65 characters

## Quick Fix

The fastest fix is to create a batch file that sets the width:

**claude65.bat:**
```batch
@echo off
mode con: cols=65 lines=51
set COLUMNS=65
set LINES=51
claude %*
```

Then use `claude65` instead of `claude` in the terminal.
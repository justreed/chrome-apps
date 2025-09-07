# Terminal Width Fix for Claude in Chrome Sidebar

## Quick Start

### Immediate Fix
```bash
# Use the wrapper script instead of 'claude' directly:
./claude65.bat     # For Command Prompt
./claude65.sh      # For Git Bash
```

### One-Time Setup
```bash
# Run the setup script to configure everything:
./setup-terminal.bat
```

## The Problems & Solutions

### Problem 1: Terminal Width (80+ chars in 65-char sidebar)
**Solution:** Force terminal to 65 columns using environment variables and stty

### Problem 2: Characters Appearing on New Lines
**Solution:** Configure input buffering with `.inputrc` and proper terminal settings

## How to Use

### Option 1: Use Wrapper Scripts (Recommended)

**For Command Prompt:**
```cmd
claude65
```

**For Git Bash:**
```bash
./claude65.sh
# or
chmod +x claude65.sh  # Make executable first time
./claude65.sh
```

### Option 2: Set Environment Manually

**Before running Claude:**
```bash
export COLUMNS=65
export LINES=51
stty cols 65 rows 51
claude
```

### Option 3: Create Permanent Alias

Add to your `.bashrc` or `.bash_profile`:
```bash
alias claude='COLUMNS=65 LINES=51 claude'
```

## Testing Your Setup

Run the test script to verify everything works:
```bash
./test-terminal-width.sh
```

You should see:
- Environment variables set to 65/51
- A test line that fits exactly in 65 characters
- No line wrapping

## What Each File Does

| File | Purpose |
|------|---------|
| `claude65.bat` | Windows batch wrapper that sets terminal to 65 chars |
| `claude65.sh` | Bash wrapper for Git Bash/Linux with 65-char width |
| `.inputrc` | Readline configuration to fix input buffering |
| `setup-terminal.bat` | One-time setup script for permanent configuration |
| `test-terminal-width.sh` | Test script to verify terminal width |

## Troubleshooting

### Still Seeing Wide Output?
1. Make sure you're using the wrapper script (`claude65`) not `claude` directly
2. Check terminal width: `echo $COLUMNS` should show `65`
3. Try: `stty cols 65` before running Claude

### Characters Still on Separate Lines?
1. Make sure `.inputrc` is in your home directory
2. Restart your terminal after setup
3. Try adding to Git Bash: `set -o emacs` (for better line editing)

### Terminal Not Responding?
1. Press `Ctrl+C` to interrupt
2. Type `reset` to reset terminal
3. Use `clear` to clear screen

## Manual Terminal Size Check

```bash
# Check current terminal size
echo "Columns: $COLUMNS"
tput cols
stty size  # Shows: rows columns

# Force resize
stty cols 65 rows 51
```

## Chrome Extension Terminal Tips

If you're developing a Chrome extension with terminal:
1. Always initialize xterm.js with explicit cols/rows
2. Send resize commands when terminal container changes
3. Buffer input locally before sending to server
4. Use `convertEol: true` for Windows compatibility

## Additional Configuration

For persistent configuration, add to your shell profile:

**.bashrc / .bash_profile:**
```bash
# Terminal size for Claude
export COLUMNS=65
export LINES=51
export CLAUDE_TERMINAL_WIDTH=65

# Better input handling
set -o emacs
bind 'set enable-bracketed-paste on'
```

**Windows Terminal settings.json:**
```json
{
    "profiles": {
        "defaults": {
            "initialCols": 65,
            "initialRows": 51
        }
    }
}
```

## Summary

Use `claude65` instead of `claude` when running in Chrome sidebar. This ensures:
- ✅ Terminal width fixed at 65 characters
- ✅ No line wrapping issues
- ✅ Proper input buffering
- ✅ Correct display in narrow terminals

**Current project folder:** chrome-apps
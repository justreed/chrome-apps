# Terminal Fix Extension

## Complete Solution for Terminal Width & Display Issues

This Chrome extension automatically fixes:
- ✅ Terminal width to 65 characters (perfect for sidebar)
- ✅ Spinner animations appearing on multiple lines
- ✅ Carriage return/line feed issues
- ✅ Character input display problems

## Installation

1. **Load the Extension:**
   - Open Chrome and go to `chrome://extensions/`
   - Enable "Developer mode" (top right)
   - Click "Load unpacked"
   - Select the `terminal-fix-extension` folder

2. **The extension is now active!**

## Usage

### Automatic Mode
The extension automatically detects and fixes terminals on any webpage.

### Manual Control
Click the extension icon in the toolbar to:
- Apply fixes manually
- Adjust terminal width/height
- Test the 65-character width
- See current status

### Keyboard Shortcut
- Press `Alt+T` to toggle fixes (customizable in Chrome settings)

## How It Works

1. **Detects Terminal Instances**
   - Finds xterm.js and other terminal implementations
   - Monitors DOM for new terminals

2. **Applies Fixes:**
   - Forces terminal to 65x51 dimensions
   - Intercepts output to fix spinner animations
   - Properly handles carriage returns
   - Injects CSS for width control

3. **Sends Configuration:**
   ```bash
   export COLUMNS=65
   export LINES=51
   stty cols 65 rows 51
   ```

## Testing

### Test in Chrome DevTools Console:
```javascript
// Check if fixes are applied
document.querySelector('.xterm')?.terminal?.cols
// Should return: 65
```

### Test Terminal Width:
```bash
# Run in terminal
echo "Width test: |$(printf '=%.0s' {1..63})|"
# Should fit exactly without wrapping
```

### Test Spinner Fix:
```bash
# This should overwrite on same line, not create new lines
for i in {1..10}; do echo -ne "\r✶ Loading... $i"; sleep 0.5; done
```

## Troubleshooting

### Fixes Not Applied?
1. Refresh the page
2. Click extension icon → "Apply Terminal Fixes"
3. Check if terminal is inside an iframe (may need additional permissions)

### Width Still Wrong?
1. Click extension icon
2. Adjust width to desired value
3. Click "Apply Terminal Fixes"

### Characters Still on New Lines?
1. Make sure extension is enabled
2. Refresh the terminal tab
3. Run: `export COLUMNS=65` in the terminal

## Configuration

Default settings:
- Width: 65 characters
- Height: 51 lines

Customize in popup or edit `CONFIG` in content.js:
```javascript
const CONFIG = {
    SIDEBAR_WIDTH: 65,
    SIDEBAR_HEIGHT: 51,
    AUTO_FIX: true,
    DEBUG: true
};
```

## Files

- `manifest.json` - Extension configuration
- `content.js` - Main fix logic (auto-injected)
- `background.js` - Service worker for tab management
- `popup.html/js` - Control panel UI
- `create-icons.py` - Icon generator

## How Spinner Fix Works

The problem: Claude uses `\r` (carriage return) to update spinners in place:
```
\r✶ Incanting...
\r✻ Incanting...  
\r✽ Incanting...
```

But the terminal shows each as a new line.

The fix: Detect spinner patterns and prepend `\x1b[K` (clear line):
```
\r\x1b[K✶ Incanting...
```

This clears the line before writing, preventing multiple lines.

## Features

- 🚀 **Automatic** - Works on page load
- 🎯 **Smart Detection** - Finds all terminal types
- 🔧 **Configurable** - Adjust width/height
- 📊 **Status Display** - See what's fixed
- 🎨 **Clean UI** - Modern popup interface
- 💾 **Persistent** - Saves your preferences

## Development

To modify the extension:
1. Edit files as needed
2. Go to `chrome://extensions/`
3. Click refresh icon on the extension card
4. Test changes

## License

MIT - Use freely!

## Support

If you encounter issues:
1. Check Chrome DevTools console for errors
2. Try manual application via popup
3. Ensure terminal is not in sandboxed iframe

---

**Current Version:** 1.0.0
**Target Width:** 65 characters (Chrome sidebar)
**Tested With:** Claude CLI, xterm.js, standard terminals
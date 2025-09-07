# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Chrome Application Manager Extension - A sophisticated browser extension for managing local applications through a centralized dashboard. The extension reads from `C:/Users/justi/code/app_register.json` to provide real-time status monitoring, command execution, and application control.

## Key Architecture

### Extension Structure
- **Manifest V3** Chrome extension with Side Panel API support
- **Background Service Worker** (`background.js`) - Handles file I/O, port checking, native messaging
- **Popup/Side Panel UI** (`popup/popup.html`) - Shared interface for both popup and side panel views
- **Modular ES6 Architecture** with dedicated modules for:
  - `appRegistry.js` - Registry file parsing and management
  - `statusChecker.js` - Multi-method application status detection
  - `searchEngine.js` - Advanced search with prioritized scoring
  - `commandRunner.js` - Command execution interface

### Application Registry
Central configuration file at `C:/Users/justi/code/app_register.json` contains:
- Application metadata (names, descriptions, ports, paths)
- Run commands (start, stop, restart, logs, status)
- Git information and deployment status
- Database connection strings
- Production deployment details

## Common Development Commands

```bash
# Load extension in Chrome
1. Navigate to chrome://extensions/
2. Enable "Developer mode"
3. Click "Load unpacked" and select app-manager-extension folder

# Test modules
Open app-manager-extension/test.html in browser

# Install native messaging host (optional, for command execution)
cd app-manager-extension/native-host
./install.bat  # Run as administrator

# Update registry file
Edit C:/Users/justi/code/app_register.json directly
```

## Important Implementation Details

### Search Implementation
- Real-time filtering with 150ms debounce for performance
- Prioritized scoring system: name matches (100) > ID (40) > description (20) > other fields (5)
- Auto-focus on search input when extension opens
- Fuzzy matching support for flexible searching

### Chrome Side Panel
- Enabled via `sidePanel` permission in manifest.json
- Shares same HTML/JS as popup for consistency
- Opens via chrome://side-panel/ or extension icon
- Persistent UI alongside web pages

### Status Detection
- Primary: Port checking via fetch to localhost
- Secondary: Docker container status
- Tertiary: Custom status commands
- Caching with 5-second TTL to prevent excessive checks

### Native Messaging
- Python host at `native-host/host.py`
- Validates dangerous commands for security
- Requires explicit extension ID registration
- Windows batch wrapper for proper execution

## Key Files to Edit

- **Add new features**: Start with `popup/popup.js` for UI logic
- **Search improvements**: Modify `lib/searchEngine.js`
- **Status checking**: Update `lib/statusChecker.js`
- **Command execution**: Edit `lib/commandRunner.js`
- **Styling**: Modify `popup/popup.css`
- **Permissions/APIs**: Update `manifest.json`

## Testing Approach

1. **Module Testing**: Use `test.html` to verify module loading
2. **UI Testing**: Load extension and test all interactions
3. **Command Testing**: Verify native host integration if installed
4. **Search Testing**: Test with various queries and filters
5. **Side Panel**: Test both popup and side panel views

## Security Considerations

- File access restricted to specific registry path
- Native host validates dangerous commands
- No arbitrary command execution without validation
- Chrome storage API for secure settings persistence
- CORS handled appropriately for localhost connections

## Current Limitations

- Native messaging requires separate installation
- File reading requires proper permissions setup
- Port checking may have false positives with CORS
- Windows-specific paths in current implementation

## Recent Improvements

- Auto-focus search box on extension open
- Real-time search with debouncing
- Prioritized search results (title > description)
- Chrome Side Panel API integration
- Improved search scoring algorithm

## Next Priority Features

Based on app_register.json analysis:
1. Application grouping/categories for better organization
2. Log viewer integration with tail functionality
3. Batch operations for starting/stopping multiple apps
4. Health monitoring beyond simple port checking
5. Git status indicators for development workflow
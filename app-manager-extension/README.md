# App Manager Chrome Extension

A Chrome extension for managing and monitoring local applications based on `app_register.json`.

## Features

- **Application Status Detection**: Automatically detects if applications are running
- **Command Execution**: Start, stop, restart applications directly from the browser
- **Robust Search**: Search applications by any attribute (name, port, type, etc.)
- **Filtering**: Filter by status (running/stopped) or type (docker, etc.)
- **JSON Viewer**: View complete application configuration in formatted JSON
- **URL Preview**: Quick access to web interfaces
- **Auto-refresh**: Refresh application list and status

## Installation

### 1. Load the Extension

1. Open Chrome and navigate to `chrome://extensions/`
2. Enable "Developer mode" in the top right
3. Click "Load unpacked"
4. Select the `app-manager-extension` folder
5. The extension will appear in your extensions bar

### 2. Set Up Native Messaging Host (Optional - for command execution)

The native messaging host enables the extension to execute commands on your system.

1. Note your extension ID from `chrome://extensions/`
2. Edit `native-host/manifest_windows.json` and replace `YOUR_EXTENSION_ID_HERE` with your actual extension ID
3. Run `native-host/install.bat` as Administrator
4. Restart Chrome

## Configuration

### app_register.json Structure

The extension expects the registry file at `C:/Users/justi/app_register.json` with this structure:

```json
{
  "applications": {
    "app_id": {
      "name": "Application Name",
      "description": "Description",
      "type": "docker|service|process",
      "local_ports": [8080],
      "run_commands": {
        "start": "command to start",
        "stop": "command to stop",
        "restart": "command to restart",
        "logs": "command for logs",
        "status": "command for status"
      },
      "web_interface": "http://localhost:8080"
    }
  }
}
```

## Usage

1. Click the extension icon in Chrome
2. The popup will show all registered applications
3. Use the search bar to find specific applications
4. Click filters to show only running/stopped/docker apps
5. Use action buttons to control applications:
   - **Start**: Start a stopped application
   - **Stop**: Stop a running application
   - **Restart**: Restart an application
   - **Logs**: View application logs
   - **JSON**: View full configuration

## Security Notes

- The extension requires file access permissions to read `app_register.json`
- Command execution is limited to predefined commands in the registry
- Dangerous commands are blocked by the native host

## Troubleshooting

### Extension doesn't load
- Check that all files are present in the directory
- Look for errors in `chrome://extensions/`
- Check the console for error messages

### Applications show as "unknown" status
- Native messaging host may not be installed
- Check if Docker is running (for Docker apps)
- Verify port checking permissions

### Commands don't execute
- Install the native messaging host
- Check the extension ID is correct in the manifest
- Run Chrome as Administrator (Windows)

## Development

### File Structure
```
app-manager-extension/
├── manifest.json          # Extension manifest
├── background.js          # Background service worker
├── popup/
│   ├── popup.html        # Main UI
│   ├── popup.js          # UI logic
│   └── popup.css         # Styling
├── lib/
│   ├── appRegistry.js    # Registry parser
│   ├── statusChecker.js  # Status detection
│   ├── searchEngine.js   # Search functionality
│   └── commandRunner.js  # Command execution
├── icons/                # Extension icons
└── native-host/         # Native messaging host
```

### Testing
1. Make changes to the code
2. Go to `chrome://extensions/`
3. Click the refresh button on the extension
4. Test the changes

## License

MIT
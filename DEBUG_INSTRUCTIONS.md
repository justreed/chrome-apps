# Debugging Chrome Extension Display Issues

## To Check Chrome Extension Console:

1. **Open the Extension's DevTools:**
   - Go to `chrome://extensions/`
   - Find "Application Manager"
   - Click "background page" or "service worker" link
   - This opens DevTools for the background script

2. **Check Popup/Side Panel Console:**
   - Right-click on the extension popup
   - Select "Inspect"
   - Look at the Console tab for any errors

3. **Common Issues to Look For:**
   - JSON parsing errors
   - Failed file reads
   - CORS errors
   - Undefined properties

## Check What Data is Being Loaded:

In the popup console, run:
```javascript
// Check loaded apps
console.log('Apps:', appManager.registry.getApps());

// Check specific app data
console.log('First app:', appManager.registry.getApps()[0]);

// Check if extra fields are present
appManager.registry.getApps().forEach(app => {
    console.log(app.id, Object.keys(app).length, 'fields');
});
```

## If Seeing Extra Content:

The issue was likely caused by:
1. **Duplicate fields** - Fixed by removing duplicate `path` property
2. **Spread operator** - Was including ALL fields from app_register.json
3. **Line endings** - Windows CRLF characters (visible as ^M)

## Fixes Applied:

1. Removed `...app` spread operator that was including everything
2. Normalized app objects to only include necessary fields
3. Fixed duplicate property definitions
4. Added selective field inclusion for demo_accounts and dependencies

## To Reload Extension:

1. Go to `chrome://extensions/`
2. Click the refresh icon on the Application Manager card
3. Test the extension again

## Check Logs:

Native host logs (if installed):
- Windows: `%USERPROFILE%\app_manager_host.log`
- Check for command execution errors

Extension storage:
```javascript
// In popup console
chrome.storage.local.get(null, (data) => console.log('Storage:', data));
```
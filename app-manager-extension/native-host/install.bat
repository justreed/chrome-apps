@echo off
echo Installing App Manager Native Messaging Host...
echo.

:: Check if running as administrator
net session >nul 2>&1
if %errorLevel% neq 0 (
    echo This script requires administrator privileges.
    echo Please run as administrator.
    pause
    exit /b 1
)

:: Get the directory where this script is located
set SCRIPT_DIR=%~dp0

:: Create the manifest with absolute path using pythonw for silent execution
echo Creating manifest with absolute path...
(
echo {
echo   "name": "com.appmanager.host",
echo   "description": "Native messaging host for App Manager Chrome Extension",
echo   "path": "%SCRIPT_DIR%host_pythonw.bat",
echo   "type": "stdio",
echo   "allowed_origins": [
echo     "chrome-extension://YOUR_EXTENSION_ID_HERE/"
echo   ]
echo }
) > "%SCRIPT_DIR%manifest_windows.json"

:: Add registry entries for Chrome
echo Adding registry entries for Chrome...
reg add "HKCU\Software\Google\Chrome\NativeMessagingHosts\com.appmanager.host" /ve /t REG_SZ /d "%SCRIPT_DIR%manifest_windows.json" /f

:: Add registry entries for Edge (optional)
echo Adding registry entries for Edge...
reg add "HKCU\Software\Microsoft\Edge\NativeMessagingHosts\com.appmanager.host" /ve /t REG_SZ /d "%SCRIPT_DIR%manifest_windows.json" /f

echo.
echo Installation complete!
echo.
echo IMPORTANT: You need to update the manifest with your extension ID:
echo 1. Load the extension in Chrome
echo 2. Copy the extension ID from chrome://extensions
echo 3. Replace YOUR_EXTENSION_ID_HERE in manifest_windows.json
echo 4. Run this installer again
echo.
pause
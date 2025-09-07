# Complete Fix for Terminal Windows Appearing

## The Problem
Chrome native messaging spawns visible console windows when executing commands.

## Solutions Implemented

### 1. **PRIMARY SOLUTION: Use pythonw.exe**
- `host_pythonw.bat` - Uses pythonw.exe which runs without console
- This is now the default in `manifest.json` and `install.bat`

### 2. **Python Script Updates**
- Added `CREATE_NO_WINDOW` flag to all subprocess calls
- Added `STARTF_USESHOWWINDOW` with `SW_HIDE` 
- Added code to hide the console window immediately on start

### 3. **Installation Steps**

**Quick Fix:**
1. Run as Administrator:
   ```
   cd app-manager-extension\native-host
   install.bat
   ```
2. Update the extension ID in `manifest_windows.json`
3. Run `install.bat` again

**Manual Registry Fix:**
If windows still appear, manually update the registry:
1. Press Win+R, type `regedit`
2. Navigate to: `HKEY_CURRENT_USER\Software\Google\Chrome\NativeMessagingHosts\com.appmanager.host`
3. Change the path to point to `host_pythonw.bat` instead of `host.bat`

### 4. **Alternative Solutions**

**Option A: Compiled Silent Executable**
```batch
compile_silent.bat
```
This creates `SilentHost.exe` that runs completely hidden (requires .NET).

**Option B: Direct pythonw in Registry**
Edit the registry to point directly to:
```
C:\Users\justi\AppData\Local\Programs\Python\Python312\pythonw.exe C:\path\to\host.py
```

## Testing

After installation:
1. Reload the Chrome extension
2. Try executing a command
3. No console windows should appear

## If Windows Still Appear

This means Chrome itself is spawning the initial window. Solutions:
1. Ensure `host_pythonw.bat` is being used (not `host.bat`)
2. Check that pythonw.exe exists at the specified path
3. Verify the registry points to the correct batch file
4. Try the compiled C# solution for complete silence

## Files Created

- `host_pythonw.bat` - Main silent launcher using pythonw
- `host_silent.bat` - Alternative using start /b
- `host_wrapper.pyw` - Python wrapper for pythonw
- `run_silent.vbs` - VBScript launcher (backup)
- `SilentHost.cs` - C# source for compiled silent host
- `compile_silent.bat` - Compiler script for C# solution
@echo off
echo Setting up terminal for 65-character width...
echo.

:: Copy inputrc to home directory
copy /Y .inputrc %USERPROFILE%\.inputrc >nul 2>&1
echo [✓] Input configuration installed

:: Set up environment variables permanently
setx COLUMNS 65 >nul 2>&1
setx LINES 51 >nul 2>&1
setx CLAUDE_TERMINAL_WIDTH 65 >nul 2>&1
echo [✓] Environment variables configured

:: Create aliases for Git Bash
echo Creating Git Bash aliases...
(
echo # Claude terminal fixes
echo export COLUMNS=65
echo export LINES=51
echo alias claude65='COLUMNS=65 LINES=51 claude'
echo alias claude-sidebar='stty cols 65 rows 51 2^>/dev/null; claude'
) >> %USERPROFILE%\.bashrc
echo [✓] Git Bash aliases created

:: Make scripts executable
echo Making scripts executable...
attrib +x claude65.sh >nul 2>&1

echo.
echo ========================================
echo Terminal setup complete!
echo ========================================
echo.
echo To use Claude with proper width:
echo   1. Command Prompt: claude65
echo   2. Git Bash: ./claude65.sh or claude-sidebar
echo   3. PowerShell: .\claude65.bat
echo.
echo The terminal will now be limited to 65 characters
echo to fit properly in the Chrome sidebar.
echo.
pause
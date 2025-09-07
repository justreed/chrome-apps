@echo off
:: Claude wrapper for 65-character terminal width (Chrome sidebar)
:: This fixes the display issues when running Claude in narrow terminals

:: Set console window size (Windows-specific)
mode con: cols=65 lines=51 2>nul

:: Set environment variables for terminal size
set COLUMNS=65
set LINES=51
set TERM=xterm-256color
set CLAUDE_TERMINAL_WIDTH=65

:: Disable line wrapping if possible
set CLAUDE_NO_WRAP=1

:: Run Claude with all arguments passed through
claude %*
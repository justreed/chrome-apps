#!/bin/bash
# Claude wrapper for 65-character terminal width (Chrome sidebar)
# Fixes display issues in narrow terminals

# Set terminal size
export COLUMNS=65
export LINES=51
export TERM=xterm-256color
export CLAUDE_TERMINAL_WIDTH=65

# Try to set terminal size with stty
stty cols 65 rows 51 2>/dev/null || true

# Disable line wrapping
export CLAUDE_NO_WRAP=1

# For better compatibility, also set these
export TERMCAP="co#65:li#51"
export TERMINFO="cols#65:lines#51"

# Clear the screen to ensure proper sizing
clear

# Run Claude with all arguments
exec claude "$@"
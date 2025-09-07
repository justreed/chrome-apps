#!/bin/bash
# Diagnostic script for terminal issues

echo "=== Terminal Diagnostics ==="
echo
echo "System Information:"
echo "  OS: $(uname -s)"
echo "  Shell: $SHELL"
echo "  Terminal: $TERM"
echo

echo "Size Detection Methods:"
echo "  1. Environment: COLUMNS=$COLUMNS, LINES=$LINES"
echo "  2. tput: cols=$(tput cols 2>/dev/null || echo 'N/A'), lines=$(tput lines 2>/dev/null || echo 'N/A')"
echo "  3. stty: $(stty size 2>/dev/null || echo 'N/A')"
echo "  4. Window size: $(echo -e '\033[18t' 2>/dev/null || echo 'N/A')"
echo

echo "Terminal Capabilities:"
echo "  Can clear: $(command -v clear >/dev/null && echo 'Yes' || echo 'No')"
echo "  Can tput: $(command -v tput >/dev/null && echo 'Yes' || echo 'No')"
echo "  Can stty: $(command -v stty >/dev/null && echo 'Yes' || echo 'No')"
echo

echo "Input Mode:"
echo "  Readline: $(set -o | grep emacs)"
echo "  Input RC: $([ -f ~/.inputrc ] && echo 'Found' || echo 'Not found')"
echo

echo "Drawing Test (65 chars wide):"
echo "┌───────────────────────────────────────────────────────────────┐"
echo "│ This box should fit exactly in a 65-character wide terminal  │"
echo "└───────────────────────────────────────────────────────────────┘"
echo

echo "Overflow Test (should wrap or be cut off):"
echo "123456789012345678901234567890123456789012345678901234567890123456789012345678901234567890"
echo "         10        20        30        40        50        60        70        80        90"
echo

echo "Input Echo Test:"
echo "Type something and press Enter (test for character-per-line issue):"
read -e -p "> " test_input
echo "Received: '$test_input' (${#test_input} chars)"
echo

echo "Recommendations:"
if [ "$COLUMNS" != "65" ]; then
    echo "  ⚠ Set COLUMNS=65 for proper width"
fi
if ! command -v stty >/dev/null; then
    echo "  ⚠ stty not available - terminal sizing may not work"
fi
if [ ! -f ~/.inputrc ]; then
    echo "  ⚠ No .inputrc found - input buffering may have issues"
fi
echo
echo "To fix: Run ./claude65.sh instead of claude"
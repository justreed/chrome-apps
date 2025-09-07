#!/bin/bash
# Test script to verify terminal width settings

echo "Terminal Width Test"
echo "==================="
echo

# Test 1: Environment variables
echo "1. Environment Variables:"
echo "   COLUMNS: ${COLUMNS:-not set}"
echo "   LINES: ${LINES:-not set}"
echo "   TERM: ${TERM:-not set}"
echo

# Test 2: tput command
echo "2. tput command:"
echo "   Columns: $(tput cols 2>/dev/null || echo 'tput not available')"
echo "   Lines: $(tput lines 2>/dev/null || echo 'tput not available')"
echo

# Test 3: stty command
echo "3. stty command:"
stty size 2>/dev/null || echo "   stty not available"
echo

# Test 4: Draw a 65-character line
echo "4. 65-character line test:"
echo "   |<--------------------- 65 characters --------------------->|"
echo "   |$( printf '=%.0s' {1..63} )|"
echo

# Test 5: Check if lines wrap
echo "5. Line wrap test (should NOT wrap in 65-char terminal):"
echo "   1234567890123456789012345678901234567890123456789012345678901234"
echo "   ^--------10--------20--------30--------40--------50--------60-65"
echo

# Test 6: Input buffer test
echo "6. Type some text and press Enter to test input buffering:"
read -p "   > " user_input
echo "   You typed: $user_input"
echo

echo "Test complete!"
echo
echo "If the lines above fit within the terminal without wrapping,"
echo "then the 65-character width is working correctly."
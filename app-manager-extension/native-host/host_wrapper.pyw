#!/usr/bin/env pythonw
"""
Silent wrapper for native messaging host
Uses pythonw to run without console window
"""

import sys
import os

# Add the directory containing this script to the path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

# Import and run the actual host
from host import main

if __name__ == '__main__':
    main()
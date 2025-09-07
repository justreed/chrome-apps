#!/usr/bin/env python3
"""
Native Messaging Host for App Manager Chrome Extension
Handles command execution and system operations
"""

import sys
import json
import struct
import subprocess
import os
import logging
from pathlib import Path

# Windows-specific constants for hiding windows
if sys.platform == 'win32':
    import ctypes
    import msvcrt
    import os as os_module
    
    # Set console window to be hidden
    try:
        # Get console window handle
        kernel32 = ctypes.WinDLL('kernel32')
        user32 = ctypes.WinDLL('user32')
        
        # Hide the console window
        hWnd = kernel32.GetConsoleWindow()
        if hWnd:
            user32.ShowWindow(hWnd, 0)  # SW_HIDE = 0
    except:
        pass
    
    # Define CREATE_NO_WINDOW if not available
    if not hasattr(subprocess, 'CREATE_NO_WINDOW'):
        subprocess.CREATE_NO_WINDOW = 0x08000000
    # Define STARTF_USESHOWWINDOW and SW_HIDE if not available  
    if not hasattr(subprocess, 'STARTF_USESHOWWINDOW'):
        subprocess.STARTF_USESHOWWINDOW = 0x00000001
    if not hasattr(subprocess, 'SW_HIDE'):
        subprocess.SW_HIDE = 0

# Setup logging
log_file = Path.home() / 'app_manager_host.log'
logging.basicConfig(
    filename=str(log_file),
    level=logging.DEBUG,
    format='%(asctime)s - %(levelname)s - %(message)s'
)

def send_message(message):
    """Send a message to the Chrome extension"""
    encoded_message = json.dumps(message).encode('utf-8')
    sys.stdout.buffer.write(struct.pack('I', len(encoded_message)))
    sys.stdout.buffer.write(encoded_message)
    sys.stdout.buffer.flush()

def read_message():
    """Read a message from the Chrome extension"""
    raw_length = sys.stdin.buffer.read(4)
    if not raw_length:
        return None
    message_length = struct.unpack('I', raw_length)[0]
    message = sys.stdin.buffer.read(message_length).decode('utf-8')
    return json.loads(message)

def execute_command(command, timeout=30):
    """Execute a shell command safely without showing window"""
    try:
        # Security check - basic validation
        dangerous_patterns = ['rm -rf /', 'format', 'del /s /q']
        for pattern in dangerous_patterns:
            if pattern in command.lower():
                return {
                    'error': 'Command contains potentially dangerous operations',
                    'success': False
                }
        
        # Setup creation flags for Windows to hide console window
        startupinfo = None
        creationflags = 0
        if sys.platform == 'win32':
            startupinfo = subprocess.STARTUPINFO()
            startupinfo.dwFlags |= subprocess.STARTF_USESHOWWINDOW
            startupinfo.wShowWindow = subprocess.SW_HIDE
            creationflags = subprocess.CREATE_NO_WINDOW
        
        # Execute command
        result = subprocess.run(
            command,
            shell=True,
            capture_output=True,
            text=True,
            timeout=timeout,
            cwd=os.path.expanduser('~'),
            startupinfo=startupinfo,
            creationflags=creationflags
        )
        
        return {
            'success': result.returncode == 0,
            'output': result.stdout,
            'error': result.stderr if result.stderr else None,
            'exitCode': result.returncode
        }
    except subprocess.TimeoutExpired:
        return {
            'success': False,
            'error': f'Command timed out after {timeout} seconds'
        }
    except Exception as e:
        logging.error(f"Command execution failed: {e}")
        return {
            'success': False,
            'error': str(e)
        }

def check_docker_status(container_name):
    """Check if a Docker container is running"""
    try:
        # Setup creation flags for Windows to hide console window
        startupinfo = None
        creationflags = 0
        if sys.platform == 'win32':
            startupinfo = subprocess.STARTUPINFO()
            startupinfo.dwFlags |= subprocess.STARTF_USESHOWWINDOW
            startupinfo.wShowWindow = subprocess.SW_HIDE
            creationflags = subprocess.CREATE_NO_WINDOW
        
        result = subprocess.run(
            f'docker ps --format "{{{{.Names}}}}" | grep "^{container_name}$"',
            shell=True,
            capture_output=True,
            text=True,
            startupinfo=startupinfo,
            creationflags=creationflags
        )
        return 'running' if result.returncode == 0 else 'stopped'
    except Exception as e:
        logging.error(f"Docker status check failed: {e}")
        return 'unknown'

def main():
    """Main message loop"""
    logging.info("Native host started")
    
    while True:
        try:
            message = read_message()
            if not message:
                break
            
            logging.debug(f"Received message: {message}")
            
            action = message.get('action')
            response = {}
            
            if action == 'ping':
                response = {'status': 'ok', 'message': 'Native host is running'}
            
            elif action == 'execute':
                command = message.get('command')
                if command:
                    response = execute_command(command)
                    response['appId'] = message.get('appId')
                    response['commandType'] = message.get('commandType')
                else:
                    response = {'error': 'No command provided'}
            
            elif action == 'checkDocker':
                container = message.get('container')
                if container:
                    status = check_docker_status(container)
                    response = {'status': status, 'container': container}
                else:
                    response = {'error': 'No container name provided'}
            
            else:
                response = {'error': f'Unknown action: {action}'}
            
            logging.debug(f"Sending response: {response}")
            send_message(response)
            
        except Exception as e:
            logging.error(f"Error in main loop: {e}")
            send_message({'error': str(e)})

if __name__ == '__main__':
    main()
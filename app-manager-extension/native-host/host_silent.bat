@echo off
:: Silent launcher using pythonw (no console window)
start /b "" pythonw "%~dp0host.py" %*
exit /b 0
@echo off
:: Run Python host with minimized window to reduce visibility
if "%1"=="" (
    start /min python "%~dp0host.py"
) else (
    python "%~dp0host.py" %*
)
@echo off
echo Compiling silent host executable...
echo.
echo This will create SilentHost.exe that runs completely hidden.
echo You need .NET Framework or .NET SDK installed.
echo.

:: Try to compile with csc (C# compiler)
where csc >nul 2>&1
if %ERRORLEVEL% EQU 0 (
    csc /target:winexe /out:SilentHost.exe SilentHost.cs
    echo Compiled successfully!
) else (
    echo C# compiler not found. 
    echo Install .NET SDK from: https://dotnet.microsoft.com/download
)

pause
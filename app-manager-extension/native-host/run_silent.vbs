' Completely silent VBScript launcher for Python native host
' No console windows will appear at all

Dim WshShell, objFSO, strPath, strPython

Set WshShell = CreateObject("WScript.Shell")
Set objFSO = CreateObject("Scripting.FileSystemObject")

' Get the directory of this script
strPath = objFSO.GetParentFolderName(WScript.ScriptFullName)

' Path to pythonw.exe (no console window version of Python)
strPython = "C:\Users\justi\AppData\Local\Programs\Python\Python312\pythonw.exe"

' Check if pythonw exists, otherwise use python
If Not objFSO.FileExists(strPython) Then
    strPython = "python"
End If

' Read from stdin and write to stdout for Chrome native messaging
' This needs to run in the foreground but hidden
Dim objShell
Set objShell = CreateObject("WScript.Shell")

' Run the Python script completely hidden (0 = hidden window)
objShell.Run """" & strPython & """ """ & strPath & "\host.py""", 0, True
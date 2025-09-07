' Silent launcher for native messaging host
' This VBScript runs the Python host without showing any windows

Set WshShell = CreateObject("WScript.Shell")
Set objFSO = CreateObject("Scripting.FileSystemObject")

' Get the directory where this script is located
strPath = objFSO.GetParentFolderName(WScript.ScriptFullName)

' Run Python host silently
' 0 = Hidden window, False = Don't wait for completion
WshShell.Run """python"" """ & strPath & "\host.py""", 0, False
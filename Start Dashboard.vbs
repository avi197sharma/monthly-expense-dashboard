Set WshShell = CreateObject("WScript.Shell")
strPath = CreateObject("Scripting.FileSystemObject").GetParentFolderName(WScript.ScriptFullName)

' Silently clean up any old server sessions
On Error Resume Next
WshShell.Run "taskkill /F /IM node.exe", 0, True

' Start the server inside a visible command prompt window
WshShell.Run "cmd /k cd /d """ & strPath & """ && title FinSphere Dashboard Server && node server.js", 1, False

' Wait 2 seconds for server port 3000 to bind
WScript.Sleep 2000

' Open Google Chrome or default browser directly
If WshShell.ExpandEnvironmentStrings("%ProgramFiles%") <> "" Then
    On Error Resume Next
    WshShell.Run """" & WshShell.ExpandEnvironmentStrings("%ProgramFiles%") & "\Google\Chrome\Application\chrome.exe"" ""http://127.0.0.1:3000""", 1, False
    If Err.Number <> 0 Then
        WshShell.Run "cmd /c start """" ""http://127.0.0.1:3000""", 0, False
    End If
Else
    WshShell.Run "cmd /c start """" ""http://127.0.0.1:3000""", 0, False
End If

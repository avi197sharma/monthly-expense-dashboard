WScript.Sleep 2000
Set WshShell = CreateObject("WScript.Shell")
WshShell.Run "cmd /c if exist ""C:\Program Files\Google\Chrome\Application\chrome.exe"" (start """" ""C:\Program Files\Google\Chrome\Application\chrome.exe"" ""http://127.0.0.1:3000"") else if exist ""C:\Program Files (x86)\Google\Chrome\Application\chrome.exe"" (start """" ""C:\Program Files (x86)\Google\Chrome\Application\chrome.exe"" ""http://127.0.0.1:3000"") else (start """" ""http://127.0.0.1:3000"")", 0, False

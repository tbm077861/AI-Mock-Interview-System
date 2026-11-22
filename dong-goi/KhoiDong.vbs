Set vo = CreateObject("WScript.Shell")
Set tep = CreateObject("Scripting.FileSystemObject")
thuMuc = tep.GetParentFolderName(WScript.ScriptFullName)
vo.CurrentDirectory = thuMuc
vo.Run """" & thuMuc & "\node\node.exe"" """ & thuMuc & "\khoi-dong.mjs""", 0, False

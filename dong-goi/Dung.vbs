Set vo = CreateObject("WScript.Shell")
Set tep = CreateObject("Scripting.FileSystemObject")
thuMuc = tep.GetParentFolderName(WScript.ScriptFullName)
vo.CurrentDirectory = thuMuc
vo.Run """" & thuMuc & "\node\node.exe"" """ & thuMuc & "\dung.mjs""", 0, True
MsgBox "Đã dừng Phỏng vấn thử bằng AI.", 64, "Phỏng vấn thử bằng AI"

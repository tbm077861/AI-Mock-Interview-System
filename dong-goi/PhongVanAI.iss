#define TenUngDung "Phỏng vấn thử bằng AI"
#define PhienBan "1.0.0"
#define TacGia "Trần Bình Minh"

[Setup]
AppId={{6B0E0C3A-7C1D-4E5B-9A52-PHONGVANAI01}
AppName={#TenUngDung}
AppVersion={#PhienBan}
AppPublisher={#TacGia}
DefaultDirName={localappdata}\Programs\PhongVanAI
DefaultGroupName={#TenUngDung}
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
OutputDir=out
OutputBaseFilename=PhongVanAI_Setup_{#PhienBan}
SetupIconFile=build\app\logo.ico
UninstallDisplayIcon={app}\logo.ico
Compression=lzma2/max
SolidCompression=yes
WizardStyle=modern
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible

[Languages]
Name: "vi"; MessagesFile: "{#TepNgonNgu}"

[Tasks]
Name: "desktopicon"; Description: "Tạo biểu tượng ngoài màn hình Desktop"; GroupDescription: "Biểu tượng:"

[Files]
Source: "build\app\*"; DestDir: "{app}"; Flags: recursesubdirs createallsubdirs ignoreversion

[Icons]
Name: "{group}\{#TenUngDung}"; Filename: "{sys}\wscript.exe"; Parameters: """{app}\KhoiDong.vbs"""; WorkingDir: "{app}"; IconFilename: "{app}\logo.ico"
Name: "{group}\Dừng {#TenUngDung}"; Filename: "{sys}\wscript.exe"; Parameters: """{app}\Dung.vbs"""; WorkingDir: "{app}"; IconFilename: "{app}\logo.ico"
Name: "{group}\Cấu hình AI (khóa API)"; Filename: "{sys}\notepad.exe"; Parameters: """{localappdata}\PhongVanAI\cau-hinh.env"""
Name: "{group}\Hướng dẫn sử dụng"; Filename: "{app}\HUONG-DAN.txt"
Name: "{group}\Gỡ cài đặt {#TenUngDung}"; Filename: "{uninstallexe}"
Name: "{autodesktop}\{#TenUngDung}"; Filename: "{sys}\wscript.exe"; Parameters: """{app}\KhoiDong.vbs"""; WorkingDir: "{app}"; IconFilename: "{app}\logo.ico"; Tasks: desktopicon

[Run]
Filename: "{sys}\wscript.exe"; Parameters: """{app}\KhoiDong.vbs"""; WorkingDir: "{app}"; Description: "Mở {#TenUngDung} ngay"; Flags: nowait postinstall skipifsilent

[UninstallRun]
Filename: "{app}\node\node.exe"; Parameters: """{app}\dung.mjs"""; WorkingDir: "{app}"; Flags: runhidden; RunOnceId: "DungMayChu"

; Instalador Windows do agente ITSM. Compile com Inno Setup depois de gerar o executável.

#define AppName "ITSM Agent"
#define AppVersion "1.0"
#define AppPublisher "TCC-Automacao-ITSM"

[Setup]
AppId={{F2A9D1B6-7C4D-4A8B-9C12-ITSMAGENT}
AppName={#AppName}
AppVersion={#AppVersion}
AppPublisher={#AppPublisher}
DefaultDirName={autopf}\{#AppName}
DefaultGroupName={#AppName}
OutputDir=..\frontend\downloads
OutputBaseFilename=ITSM-Agent-Setup
Compression=lzma
SolidCompression=yes
PrivilegesRequired=lowest

[Files]
Source: "..\dist\ITSM-Agent.exe"; DestDir: "{app}"; Flags: ignoreversion

[Icons]
Name: "{userstartup}\{#AppName}"; Filename: "{app}\ITSM-Agent.exe"; Comment: "Iniciar o agente ITSM em segundo plano"
Name: "{autoprograms}\{#AppName}"; Filename: "{app}\ITSM-Agent.exe"

[Run]
Filename: "{app}\ITSM-Agent.exe"; Description: "Iniciar o agente ITSM"; Flags: nowait postinstall skipifsilent

[UninstallRun]
Filename: "{cmd}"; Parameters: "/C del ""{userappdata}\TCC-Automacao-ITSM\agente.json"""; Flags: runhidden

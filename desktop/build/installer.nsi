; 紙研 Windows 安裝程式 · 作者:ArchieKUO
; 用法：makensis -DVERSION=2.0.0 -DSRC=..\release\win-unpacked -DOUT=..\release\Zhiyan-Setup-2.0.0.exe installer.nsi
Unicode true
ManifestDPIAware true
SetCompressor /SOLID lzma
SetCompressorDictSize 64

!ifndef VERSION
  !define VERSION "2.0.0"
!endif
!define APPNAME "紙研"
!define EXE "Zhiyan.exe"
!define APPID "tw.archiekuo.zhiyan"
!define UNINST_KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\Zhiyan"
!define APP_KEY "Software\ArchieKUO\Zhiyan"
!define UNINST_EXE "解除安裝紙研.exe"

!include "MUI2.nsh"
!include "FileFunc.nsh"
!include "LogicLib.nsh"

Name "${APPNAME}"
Caption "${APPNAME} ${VERSION} 安裝程式"
OutFile "${OUT}"
InstallDir "$LOCALAPPDATA\Programs\${APPNAME}"
InstallDirRegKey HKCU "${APP_KEY}" "InstallDir"
RequestExecutionLevel user
BrandingText "${APPNAME} ${VERSION} · 作者:ArchieKUO"
ShowInstDetails nevershow
ShowUninstDetails nevershow

VIProductVersion "${VERSION}.0"
VIAddVersionKey /LANG=1028 "ProductName" "${APPNAME}"
VIAddVersionKey /LANG=1028 "CompanyName" "ArchieKUO"
VIAddVersionKey /LANG=1028 "FileDescription" "${APPNAME} 安裝程式"
VIAddVersionKey /LANG=1028 "FileVersion" "${VERSION}"
VIAddVersionKey /LANG=1028 "ProductVersion" "${VERSION}"
VIAddVersionKey /LANG=1028 "LegalCopyright" "Copyright © 2026 ArchieKUO"

!define MUI_ICON "icon.ico"
!define MUI_UNICON "icon.ico"
!define MUI_ABORTWARNING
!define MUI_WELCOMEPAGE_TITLE "歡迎安裝${APPNAME} ${VERSION}"
!define MUI_WELCOMEPAGE_TEXT "${APPNAME}是可以編輯 Word（.docx）、閱讀 PDF 的文書軟體。$\r$\n$\r$\n文件會存在 Google 雲端硬碟的「紙研」資料夾，手機也能看。$\r$\n$\r$\n安裝不需要系統管理員權限。$\r$\n$\r$\n作者：ArchieKUO"
!define MUI_FINISHPAGE_RUN "$INSTDIR\${EXE}"
!define MUI_FINISHPAGE_RUN_TEXT "立即開啟${APPNAME}"
!define MUI_FINISHPAGE_TEXT "${APPNAME}已經安裝完成。$\r$\n$\r$\n想用${APPNAME}直接開啟 Word 或 PDF：在檔案上按右鍵 →「開啟檔案」→「選擇其他應用程式」→ 選${APPNAME}，再勾選「一律使用此應用程式」。"

!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "TradChinese"

!macro RegisterType EXT PROGID DESC
  WriteRegStr HKCU "Software\Classes\${PROGID}" "" "${DESC}"
  WriteRegStr HKCU "Software\Classes\${PROGID}" "FriendlyTypeName" "${DESC}"
  WriteRegStr HKCU "Software\Classes\${PROGID}\DefaultIcon" "" "$INSTDIR\${EXE},0"
  WriteRegStr HKCU "Software\Classes\${PROGID}\shell\open" "FriendlyAppName" "${APPNAME}"
  WriteRegStr HKCU "Software\Classes\${PROGID}\shell\open\command" "" '"$INSTDIR\${EXE}" "%1"'
  WriteRegStr HKCU "Software\Classes\${EXT}\OpenWithProgids" "${PROGID}" ""
  WriteRegStr HKCU "Software\Classes\Applications\${EXE}\SupportedTypes" "${EXT}" ""
  WriteRegStr HKCU "${APP_KEY}\Capabilities\FileAssociations" "${EXT}" "${PROGID}"
!macroend
!macro UnregisterType EXT PROGID
  DeleteRegKey HKCU "Software\Classes\${PROGID}"
  DeleteRegValue HKCU "Software\Classes\${EXT}\OpenWithProgids" "${PROGID}"
!macroend



Section "Install"
  SetShellVarContext current
  SetOutPath "$INSTDIR"
  ; 更新時先清掉舊的程式檔（不會動到文件和設定）
  RMDir /r "$INSTDIR\resources"
  RMDir /r "$INSTDIR\locales"
  File /r "${SRC}\*.*"
  WriteUninstaller "$INSTDIR\${UNINST_EXE}"

  CreateShortCut "$SMPROGRAMS\${APPNAME}.lnk" "$INSTDIR\${EXE}" "" "$INSTDIR\${EXE}" 0 SW_SHOWNORMAL "" "${APPNAME}：編輯 Word、閱讀 PDF"
  CreateShortCut "$DESKTOP\${APPNAME}.lnk" "$INSTDIR\${EXE}" "" "$INSTDIR\${EXE}" 0 SW_SHOWNORMAL "" "${APPNAME}：編輯 Word、閱讀 PDF"

  WriteRegStr HKCU "${APP_KEY}" "InstallDir" "$INSTDIR"
  ; 「開啟檔案」清單、預設應用程式
  WriteRegStr HKCU "Software\Classes\Applications\${EXE}" "FriendlyAppName" "${APPNAME}"
  WriteRegStr HKCU "Software\Classes\Applications\${EXE}\DefaultIcon" "" "$INSTDIR\${EXE},0"
  WriteRegStr HKCU "Software\Classes\Applications\${EXE}\shell\open\command" "" '"$INSTDIR\${EXE}" "%1"'
  WriteRegStr HKCU "${APP_KEY}\Capabilities" "ApplicationName" "${APPNAME}"
  WriteRegStr HKCU "${APP_KEY}\Capabilities" "ApplicationDescription" "編輯 Word（.docx）、閱讀 PDF 的文書軟體"
  WriteRegStr HKCU "${APP_KEY}\Capabilities" "ApplicationIcon" "$INSTDIR\${EXE},0"
  !insertmacro RegisterType ".docx" "Zhiyan.docx" "Word 文件"
  !insertmacro RegisterType ".pdf" "Zhiyan.pdf" "PDF 文件"
  !insertmacro RegisterType ".txt" "Zhiyan.txt" "文字文件"
  WriteRegStr HKCU "Software\RegisteredApplications" "${APPNAME}" "${APP_KEY}\Capabilities"

  ; 控制台「應用程式」清單
  ${GetSize} "$INSTDIR" "/S=0K" $0 $1 $2
  WriteRegStr HKCU "${UNINST_KEY}" "DisplayName" "${APPNAME}"
  WriteRegStr HKCU "${UNINST_KEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${UNINST_KEY}" "Publisher" "ArchieKUO"
  WriteRegStr HKCU "${UNINST_KEY}" "DisplayIcon" "$INSTDIR\${EXE},0"
  WriteRegStr HKCU "${UNINST_KEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${UNINST_KEY}" "UninstallString" '"$INSTDIR\${UNINST_EXE}"'
  WriteRegStr HKCU "${UNINST_KEY}" "QuietUninstallString" '"$INSTDIR\${UNINST_EXE}" /S'
  WriteRegDWORD HKCU "${UNINST_KEY}" "EstimatedSize" $0
  WriteRegDWORD HKCU "${UNINST_KEY}" "NoModify" 1
  WriteRegDWORD HKCU "${UNINST_KEY}" "NoRepair" 1

  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
SectionEnd

Section "Uninstall"
  SetShellVarContext current
  Delete "$SMPROGRAMS\${APPNAME}.lnk"
  Delete "$DESKTOP\${APPNAME}.lnk"
  !insertmacro UnregisterType ".docx" "Zhiyan.docx"
  !insertmacro UnregisterType ".pdf" "Zhiyan.pdf"
  !insertmacro UnregisterType ".txt" "Zhiyan.txt"
  DeleteRegKey HKCU "Software\Classes\Applications\${EXE}"
  DeleteRegValue HKCU "Software\RegisteredApplications" "${APPNAME}"
  DeleteRegKey HKCU "${APP_KEY}"
  DeleteRegKey HKCU "${UNINST_KEY}"
  ; 只刪紙研自己的程式檔；文件（雲端硬碟裡的紙研資料夾）和設定都保留
  RMDir /r "$INSTDIR\resources"
  RMDir /r "$INSTDIR\locales"
  Delete "$INSTDIR\${EXE}"
  Delete "$INSTDIR\*.dll"
  Delete "$INSTDIR\*.pak"
  Delete "$INSTDIR\*.bin"
  Delete "$INSTDIR\*.dat"
  Delete "$INSTDIR\vk_swiftshader_icd.json"
  Delete "$INSTDIR\LICENSE.electron.txt"
  Delete "$INSTDIR\LICENSES.chromium.html"
  Delete "$INSTDIR\${UNINST_EXE}"
  RMDir "$INSTDIR"
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
SectionEnd

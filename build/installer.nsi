; Kontor – Windows-Installer (ohne Administratorrechte, je Benutzer)
; Ersetzt eine bestehende Installation (Kontor 1.8.0 mit Updates bis 2.2.4, „HMS Rechnung smart“) im selben Ordner.
; Daten bleiben erhalten: Datenbank, %APPDATA%\Kontor (Verbindung, Zugang, Einstellungen) und der Ablage-Ordner werden nie angefasst.
; JK Soft · Jens Kutzscher, Leipzig · Apache 2.0
Unicode true
SetCompressor /SOLID lzma
!include "MUI2.nsh"
!include "FileFunc.nsh"
!include "nsDialogs.nsh"
!include "LogicLib.nsh"
!define NAME "Kontor"
!define EXE "Kontor.exe"
!define KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\de.hms.rechnungsmart"
Name "${NAME} ${VERSION}"
OutFile "${OUT}"
InstallDir "$LOCALAPPDATA\Programs\${NAME}"
RequestExecutionLevel user
BrandingText "${NAME} ${VERSION} – JK Soft · Jens Kutzscher"
VIProductVersion "${VERSION4}"
VIAddVersionKey /LANG=1031 "ProductName" "${NAME}"
VIAddVersionKey /LANG=1031 "CompanyName" "JK Soft · Jens Kutzscher, Leipzig"
VIAddVersionKey /LANG=1031 "FileDescription" "${NAME} – Installation"
VIAddVersionKey /LANG=1031 "FileVersion" "${VERSION}"
VIAddVersionKey /LANG=1031 "ProductVersion" "${VERSION}"
VIAddVersionKey /LANG=1031 "LegalCopyright" "© 2026 JK Soft · Jens Kutzscher – Apache 2.0"
!define MUI_ICON "${ICON}"
!define MUI_UNICON "${ICON}"
!define MUI_ABORTWARNING
!define MUI_WELCOMEPAGE_TITLE "Willkommen bei ${NAME} ${VERSION}"
!define MUI_WELCOMEPAGE_TEXT "Rechnung diktiert, bevor der Motor aus ist.$\r$\n$\r$\n•  Rechnung per Sprache – unterwegs diktieren, am Rechner prüfen$\r$\n•  In einer Minute zur Rechnung – Konditionen mit einem Klick$\r$\n•  E-Rechnung inklusive (ZUGFeRD, XRechnung)$\r$\n•  GoBD-fest – festgeschrieben heißt fest$\r$\n•  Deine Daten bleiben bei dir – kein Abo$\r$\n$\r$\nDieser Assistent installiert ${NAME} auf diesem Computer. Eine ältere Kontor-Version wird ersetzt; Rechnungen, Kunden und Einstellungen bleiben erhalten."
!define MUI_FINISHPAGE_RUN "$INSTDIR\${EXE}"
!define MUI_FINISHPAGE_RUN_TEXT "${NAME} jetzt starten"
!insertmacro MUI_PAGE_WELCOME
Page custom ArtSeite ArtSeiteFertig
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "German"

Var Dlg
Var RLokal
Var RServer
Var Art
Var Bestand

Function .onInit
  StrCpy $Art "lokal"
  StrCpy $Bestand "0"
  ; Bestehende Einrichtung? Dann übernimmt Kontor beim ersten Start alles selbst – keine Auswahl nötig.
  IfFileExists "$APPDATA\Kontor\verbindung.json" 0 +2
    StrCpy $Bestand "1"
  ; laufendes Programm beenden
  nsExec::Exec 'taskkill /F /IM "${EXE}" /T'
  nsExec::Exec 'taskkill /F /IM "HMS Rechnung smart.exe" /T'
  ; ältere Installationen mit anderer Kennung („HMS Rechnung smart“) still entfernen – Daten bleiben
  StrCpy $R0 0
  schleife:
    EnumRegKey $R1 HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall" $R0
    StrCmp $R1 "" fertig
    IntOp $R0 $R0 + 1
    StrCmp $R1 "de.hms.rechnungsmart" schleife
    ReadRegStr $R2 HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\$R1" "DisplayName"
    StrCpy $R4 $R2 18
    StrCmp $R4 "HMS Rechnung smart" 0 schleife
    ReadRegStr $R3 HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\$R1" "QuietUninstallString"
    StrCmp $R3 "" 0 ausfuehren
    ReadRegStr $R3 HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\$R1" "UninstallString"
    StrCmp $R3 "" schleife
    StrCpy $R3 '$R3 /S'
  ausfuehren:
    ExecWait '$R3'
    DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\$R1"
    StrCpy $R0 0
    Goto schleife
  fertig:
FunctionEnd

; Auswahl „Lokal auf diesem Rechner“ / „Mit Server“ (nur bei Neueinrichtung)
Function ArtSeite
  ${If} $Bestand == "1"
    Abort
  ${EndIf}
  !insertmacro MUI_HEADER_TEXT "Wo sollen Ihre Daten liegen?" "Das lässt sich später unter „Sicherung & Datenquelle“ ändern."
  nsDialogs::Create 1018
  Pop $Dlg
  ${NSD_CreateRadioButton} 0 10u 100% 12u "Lokal auf diesem Rechner (empfohlen für einen Arbeitsplatz)"
  Pop $RLokal
  ${NSD_CreateLabel} 12u 24u 95% 22u "Die Datenbank liegt im Benutzerordner dieses Computers. Kein Internetdienst nötig."
  Pop $0
  ${NSD_CreateRadioButton} 0 54u 100% 12u "Mit Server (Supabase oder eigener PostgreSQL-Server)"
  Pop $RServer
  ${NSD_CreateLabel} 12u 68u 95% 30u "Für mehrere Rechner mit denselben Daten. Die Zugangsdaten tragen Sie beim ersten Start ein; das Passwort wird verschlüsselt gespeichert."
  Pop $0
  ${If} $Art == "server"
    ${NSD_Check} $RServer
  ${Else}
    ${NSD_Check} $RLokal
  ${EndIf}
  nsDialogs::Show
FunctionEnd
Function ArtSeiteFertig
  ${NSD_GetState} $RServer $0
  ${If} $0 == ${BST_CHECKED}
    StrCpy $Art "server"
  ${Else}
    StrCpy $Art "lokal"
  ${EndIf}
FunctionEnd

Section "Programm" SecMain
  SetShellVarContext current
  ; alten Programmordner vollständig ersetzen (keine Reste alter Versionen); Benutzerdaten liegen woanders
  RMDir /r "$INSTDIR"
  SetOutPath "$INSTDIR"
  File /r "${SRC}\*.*"
  WriteUninstaller "$INSTDIR\Deinstallieren.exe"
  ${If} $Bestand == "0"
    CreateDirectory "$APPDATA\Kontor"
    FileOpen $1 "$APPDATA\Kontor\installwahl.json" w
    FileWrite $1 '{"art":"$Art","version":"${VERSION}"}'
    FileClose $1
  ${EndIf}
  Delete "$DESKTOP\HMS Rechnung smart.lnk"
  RMDir /r "$SMPROGRAMS\HMS Rechnung smart"
  CreateShortCut "$DESKTOP\${NAME}.lnk" "$INSTDIR\${EXE}" "" "$INSTDIR\${EXE}" 0
  CreateDirectory "$SMPROGRAMS\${NAME}"
  CreateShortCut "$SMPROGRAMS\${NAME}\${NAME}.lnk" "$INSTDIR\${EXE}" "" "$INSTDIR\${EXE}" 0
  CreateShortCut "$SMPROGRAMS\${NAME}\${NAME} deinstallieren.lnk" "$INSTDIR\Deinstallieren.exe"
  WriteRegStr HKCU "${KEY}" "DisplayName" "${NAME}"
  WriteRegStr HKCU "${KEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${KEY}" "Publisher" "JK Soft · Jens Kutzscher, Leipzig"
  WriteRegStr HKCU "${KEY}" "DisplayIcon" "$INSTDIR\${EXE},0"
  WriteRegStr HKCU "${KEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${KEY}" "UninstallString" '"$INSTDIR\Deinstallieren.exe"'
  WriteRegStr HKCU "${KEY}" "QuietUninstallString" '"$INSTDIR\Deinstallieren.exe" /S'
  WriteRegDWORD HKCU "${KEY}" "NoModify" 1
  WriteRegDWORD HKCU "${KEY}" "NoRepair" 1
  ${GetSize} "$INSTDIR" "/S=0K" $0 $1 $2
  WriteRegDWORD HKCU "${KEY}" "EstimatedSize" $0
SectionEnd

Section "Uninstall"
  SetShellVarContext current
  nsExec::Exec 'taskkill /F /IM "${EXE}" /T'
  Delete "$DESKTOP\${NAME}.lnk"
  RMDir /r "$SMPROGRAMS\${NAME}"
  RMDir /r "$INSTDIR"
  DeleteRegKey HKCU "${KEY}"
  ; Datenbank, Verbindung, Zugang, Updates und Ablage-Ordner bleiben bewusst erhalten
SectionEnd

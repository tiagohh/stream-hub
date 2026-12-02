!macro customUnInstall
  ${ifNot} ${Silent}
    ${ifNot} ${isUpdated}
      MessageBox MB_YESNO|MB_ICONQUESTION|MB_DEFBUTTON2 "Also delete my StreamHub data (settings, saved logins, logs and upload history)?$\r$\n$\r$\nChoose No to keep it for a future reinstall." IDNO streamhubKeepData
      ${if} $installMode == "all"
        SetShellVarContext current
      ${endif}
      RMDir /r "$APPDATA\${APP_FILENAME}"
      ${if} $installMode == "all"
        SetShellVarContext all
      ${endif}
      streamhubKeepData:
    ${endif}
  ${endif}
!macroend

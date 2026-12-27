@echo off
setlocal
cd /d "%LOCALAPPDATA%\RiderStory\OpenWA-0.41.5" || exit /b 1
findstr /L /C:"activeApp.listen(port,'127.0.0.1')" dist\main.js >nul || exit /b 1
set "NODE_ENV=production"
set "PORT=2785"
"..\node22\node_modules\node-win-x64\bin\node.exe" dist\main.js

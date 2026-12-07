@echo off
chcp 65001 >nul
setlocal
title 問卷系統啟動器

rem ===== 路徑：這個檔案放在 survey2 裡，backend 在上一層 =====
set "FRONTEND=%~dp0"
set "BACKEND=%~dp0..\backend"
set "URL=http://localhost:4200"

echo ========================================
echo   問卷系統啟動器
echo ========================================
echo.

if not exist "%BACKEND%\mvnw.cmd" (
  echo [錯誤] 找不到後端資料夾：%BACKEND%
  echo        這個檔案要放在 survey2 資料夾裡，且 backend 和 survey2 在同一層
  pause
  exit /b 1
)

rem ===== 0. 檢查 MySQL（3306） =====
call :is_listening 3306
if errorlevel 1 (
  echo [警告] 偵測不到 MySQL（port 3306），後端可能會啟動失敗
  echo        請確認 MySQL 服務已經啟動
  echo.
)

rem ===== 1. 後端（8080） =====
call :is_listening 8080
if not errorlevel 1 (
  echo [後端] 已經在執行中，略過
) else (
  echo [後端] 啟動中，會開一個新視窗...
  start "Survey Backend" /D "%BACKEND%" cmd /k "mvnw.cmd spring-boot:run"
  call :wait_port 8080 180 後端
  if errorlevel 1 goto :failed
)
echo.

rem ===== 2. 前端（4200） =====
call :is_listening 4200
if not errorlevel 1 (
  echo [前端] 已經在執行中，略過
) else (
  if not exist "%FRONTEND%node_modules" (
    echo [前端] 第一次執行，先安裝套件（npm install）...
    pushd "%FRONTEND%"
    call npm install
    popd
  )
  echo [前端] 啟動中，會開一個新視窗...
  rem --host 0.0.0.0：讓同一個網路裡的其他裝置也能用「這台電腦的 IP:4200」連進來
  start "Survey Frontend" /D "%FRONTEND%" cmd /k "npx ng serve --host 0.0.0.0"
  call :wait_port 4200 180 前端
  if errorlevel 1 goto :failed
)
echo.

rem ===== 3. 開瀏覽器 =====
echo 全部啟動完成，開啟瀏覽器：%URL%
start "" "%URL%"
echo.
echo 要關閉前後端，請執行「關閉問卷系統.bat」，或直接關掉那兩個視窗
timeout /t 5 >nul
exit /b 0

:failed
echo.
echo 啟動失敗，請查看「Survey Backend」或「Survey Frontend」視窗裡的錯誤訊息
pause
exit /b 1

rem ===== 工具：檢查 port 有沒有在監聽（有 = errorlevel 0） =====
:is_listening
netstat -ano | findstr /R /C:":%~1 .*LISTENING" >nul
exit /b %errorlevel%

rem ===== 工具：等待 port 開始監聽，最多等 %2 秒 =====
:wait_port
set /a "_waited=0"
:wait_loop
call :is_listening %~1
if not errorlevel 1 (
  echo [%~3] 啟動完成（port %~1）
  exit /b 0
)
if %_waited% geq %~2 (
  echo [%~3] 等了 %~2 秒還沒啟動完成
  exit /b 1
)
timeout /t 3 /nobreak >nul
set /a "_waited+=3"
echo [%~3] 等待中... %_waited% 秒
goto :wait_loop

@echo off
chcp 65001 >nul
title 關閉問卷系統

echo 關閉前端和後端...
rem 關掉啟動器開的兩個視窗（連同裡面的 Node、Java 程式）
taskkill /FI "WINDOWTITLE eq Survey Backend*" /T /F >nul 2>&1
taskkill /FI "WINDOWTITLE eq Survey Frontend*" /T /F >nul 2>&1

rem 如果前後端不是用啟動器開的，改用 port 找出程式關掉
for /f "tokens=5" %%p in ('netstat -ano ^| findstr /R /C:":8080 .*LISTENING"') do taskkill /PID %%p /T /F >nul 2>&1
for /f "tokens=5" %%p in ('netstat -ano ^| findstr /R /C:":4200 .*LISTENING"') do taskkill /PID %%p /T /F >nul 2>&1

echo 已關閉
timeout /t 3 >nul

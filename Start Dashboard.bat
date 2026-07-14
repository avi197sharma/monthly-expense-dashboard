@echo off
title FinSphere | Monthly Expense Dashboard Server
color 0A
echo ==============================================================
echo       FinSphere - Abhishek & Shrasti Financial Dashboard
echo ==============================================================
echo.
echo Cleaning up any old server sessions...
taskkill /F /IM node.exe >nul 2>&1
echo.
echo Starting local server...
cd /d "%~dp0"
node server.js
echo.
echo Server has stopped or encountered an error.
pause

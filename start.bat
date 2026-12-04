@echo off
chcp 65001 >nul
cd /d "%~dp0"
title AI Doanh Nghiệp Việt
echo.
echo   AI Doanh Nghiệp Việt
echo   Dang khoi dong may chu...
echo.
node server.js
echo.
echo   May chu da dung. Nhan phim bat ky de thoat.
pause >nul
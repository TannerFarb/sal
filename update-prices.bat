@echo off
rem Downloads today's official prices and refreshes data\prices.js
cd /d "%~dp0backend"
python update_prices.py
pause

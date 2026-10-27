@echo off
rem Starts the standalone Social Content Preview (Instagram/LinkedIn simulator) at http://localhost:8081/.
rem Needs only PHP 8 - no WordPress, WooCommerce or database. Settings: simulator.env (see simulator.env.example).
rem Options: --no-browser  --port=8082  --host=localhost  --check (validate content and prerequisites only)
rem Stop: Ctrl+C or close this window. The website, if running, is not affected.
setlocal
set "SH_PHP_CONFIG=simulator.env"
call "%~dp0scripts\php.cmd" "%~dp0scripts\simulator.php" %*
set "RC=%ERRORLEVEL%"
if not "%RC%"=="0" echo %cmdcmdline% | find /i "%~0" >nul && pause
exit /b %RC%

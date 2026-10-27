@echo off
rem Runs a PHP script with PHP found from: PHP_BIN (environment), PHP_BIN in the settings files listed in
rem SH_PHP_CONFIG (default: simulator.env), php on PATH, or a standard XAMPP install.   Usage: php.cmd script.php [args]
setlocal
set "ROOT=%~dp0.."
if not defined SH_PHP_CONFIG set "SH_PHP_CONFIG=simulator.env"
if not defined PHP_BIN for %%f in (%SH_PHP_CONFIG%) do if not defined PHP_BIN if exist "%ROOT%\%%f" (
  for /f "usebackq eol=# tokens=1,* delims==" %%a in ("%ROOT%\%%f") do if /i "%%a"=="PHP_BIN" if not "%%b"=="" set "PHP_BIN=%%b"
)
if not defined PHP_BIN (
  where php >nul 2>nul && set "PHP_BIN=php"
)
if not defined PHP_BIN if exist "C:\xampp\php\php.exe" set "PHP_BIN=C:\xampp\php\php.exe"
if not defined PHP_BIN (
  echo ERROR: PHP was not found. Install PHP 8.x ^(for example XAMPP^) and either add it to PATH
  echo        or set PHP_BIN to the full path of php.exe in %SH_PHP_CONFIG: = or %.
  exit /b 1
)
if not exist "%PHP_BIN%" if /i not "%PHP_BIN%"=="php" (
  echo ERROR: PHP_BIN points to "%PHP_BIN%", which does not exist. Fix PHP_BIN in %SH_PHP_CONFIG: = or %.
  exit /b 1
)
"%PHP_BIN%" %*

@echo off
rem Reads ee.ge prices from this computer (ee.ge refuses cloud servers).
rem Started by the Windows scheduled task "Kera price sync (ee.ge)".
cd /d "%~dp0.."
if not exist .catalog mkdir .catalog
echo ---- %date% %time% >> .catalog\price-sync-ee.log
"C:\Program Files\nodejs\node.exe" --no-warnings --env-file=.env.price-sync scripts/price-sync.mjs --shop=ee.ge >> .catalog\price-sync-ee.log 2>&1

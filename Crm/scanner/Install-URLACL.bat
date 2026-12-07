@echo off
netsh http add urlacl url=http://127.0.0.1:17832/ user=%USERDOMAIN%\%USERNAME%
pause

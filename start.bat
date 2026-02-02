@echo off
echo ========================================
echo   Real-Time Pitch Detection Tuner
echo ========================================
echo.
echo Starting local server on port 8000...
echo.
echo Open your browser and navigate to:
echo   http://localhost:8000
echo.
echo Press Ctrl+C to stop the server
echo ========================================
echo.

python -m http.server 8000

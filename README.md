# Pitch Tuner - Real-Time Pitch Detection

A professional web-based tuner that detects pitch from microphone input in real-time using signal processing.

🎵 **[Live Demo](https://tejcodess.github.io/tuner/)**

## Features

- ✨ Real-time pitch detection with <30ms latency
- 🎯 Accurate tuning within ±5 cents
- 🎵 Musical note display with octave indication
- 📊 Visual tuning indicator with sharp/flat zones
- 🌊 Live waveform visualization
- ⚙️ Adjustable settings (reference frequency, sensitivity)
- 📱 Responsive design - works on desktop and mobile
- 🌐 No backend required - pure client-side processing
- 🚀 No external dependencies - pure JavaScript!

## Quick Start

### Option 1: Direct File Access
Simply open `index.html` in your browser.

### Option 2: Local Server
```bash
# Double-click start.bat, or run:
python -m http.server 8000
```
Then navigate to `http://localhost:8000`

## How to Use

1. Click **"Start Tuner"**
2. Grant microphone permission
3. Sing or play a note
4. Watch the real-time pitch detection!

## Technology

- **Pure JavaScript** - No external libraries
- **Autocorrelation Algorithm** - Robust pitch detection
- **Web Audio API** - Real-time audio processing
- **HTML5 Canvas** - Waveform visualization

## Browser Support

- ✅ Chrome 60+
- ✅ Firefox 55+
- ✅ Safari 11+
- ✅ Edge 79+

## Files

- `index.html` - Main application
- `style.css` - Professional dark theme styling
- `tuner.js` - Core pitch detection logic
- `troubleshooting.html` - Help guide
- `start.bat` - Quick launch script

## License

MIT License - Free to use and modify

---

Built with ❤️ using vanilla JavaScript and the Web Audio API

# Electron Quick Start Guide

## Installation

Already done! All dependencies are installed.

## Common Commands

### Development
```bash
# Regular web development (with Vite HMR)
npm run dev

# Electron development mode
npm run dev:electron
```

### Building Windows Desktop App

#### Quick Build (Recommended for Testing)
```bash
# Build portable executable (single .exe file, no installation)
npm run build:win:portable
```
📦 Output: `release/1.0.0/InsightVex-1.0.0-portable.exe`

#### Full Build (Recommended for Distribution)
```bash
# Build NSIS installer (professional installation wizard)
npm run build:win
```
📦 Output: `release/1.0.0/InsightVex-1.0.0-x64.exe`

#### Build Everything
```bash
# Build both installer and portable versions
npm run build:electron
```

## What Each Build Type Does

| Build Type | Output | Size | Use Case |
|------------|--------|------|----------|
| **Portable** | Single `.exe` | ~150MB | Quick testing, USB drives, no install |
| **NSIS Installer** | Setup `.exe` | ~150MB | Professional distribution, Start Menu shortcuts |

## First Build Checklist

Before building for the first time:

- [x] ✅ Dependencies installed
- [x] ✅ Electron configuration created
- [x] ✅ Vite config updated
- [ ] ⚠️  Check icon exists: `public/icon-512x512.png`
- [ ] ⚠️  Configure API endpoint (see below)

## Configuring API Endpoint

The desktop app needs to know where your backend server is.

### Method 1: Edit environment file

Create `/client/.env.production`:
```
VITE_API_URL=http://10.74.53.15:3000
```

### Method 2: Update API configuration

Edit your API client (e.g., `src/lib/api.ts` or similar) to use the correct endpoint.

## Testing the Build

1. **Build portable version:**
   ```bash
   npm run build:win:portable
   ```

2. **Find the executable:**
   ```
   client/release/1.0.0/InsightVex-1.0.0-portable.exe
   ```

3. **Run it:**
   - Double-click the `.exe` file
   - The app should launch in a desktop window
   - Login should work if your backend server is running

## Troubleshooting Quick Fixes

### "Cannot find icon"
```bash
# Option 1: Remove icon from package.json temporarily
# Edit package.json, line 45: remove the icon line

# Option 2: Copy an icon
cp public/icon-192x192.png public/icon-512x512.png
```

### "Build fails"
```bash
# Clean and rebuild
npm run clean
npm install
npm run build:win:portable
```

### "White screen when app launches"
- Backend server must be running
- Check API endpoint configuration
- Open DevTools in the app: `Ctrl + Shift + I`

## Build Time Expectations

| Action | Time |
|--------|------|
| React build | ~30 seconds |
| Electron build | ~2-3 minutes |
| Total first build | ~3-4 minutes |
| Subsequent builds | ~3 minutes |

## File Sizes

- Development: ~500MB (node_modules)
- Built app: ~150-200MB (typical for Electron)
- Installer: ~150MB

## Next Steps After First Build

1. ✅ Test the portable executable
2. ✅ Verify login and API calls work
3. ✅ Test all major features
4. ✅ Build the installer version
5. ✅ Test installation on clean Windows machine
6. 📝 Consider code signing for production distribution

## Need Help?

- Full guide: See `ELECTRON_BUILD.md`
- Electron issues: Check console with `Ctrl + Shift + I`
- Build errors: Check the terminal output
- Backend issues: Check backend server logs

## Production Checklist

Before distributing to users:

- [ ] App icon updated
- [ ] Version number updated in `package.json`
- [ ] API endpoint configured
- [ ] All features tested
- [ ] Tested on clean Windows installation
- [ ] Consider code signing (for Windows SmartScreen)
- [ ] Create release notes
- [ ] Upload to distribution server

## Quick Commands Reference

```bash
# Development
npm run dev              # Web dev mode
npm run dev:electron     # Electron dev mode

# Building
npm run build            # Build React app only
npm run build:win        # Build Windows installer
npm run build:win:portable  # Build portable .exe
npm run build:electron   # Build all formats

# Maintenance
npm run clean            # Clean build artifacts
npm run reinstall        # Reinstall dependencies
```

---

**Ready to build?** Start with:
```bash
npm run build:win:portable
```

The executable will be in `release/1.0.0/InsightVex-1.0.0-portable.exe`! 🚀

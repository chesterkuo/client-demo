# InsightVex - Electron Desktop Application Build Guide

This guide explains how to build the InsightVex desktop application for Windows using Electron.

## Prerequisites

- Node.js 18+ installed
- npm or yarn package manager
- Windows (for Windows builds) or Linux/macOS with Wine (for cross-platform builds)

## Project Structure

```
client/
├── electron/
│   ├── main.ts          # Electron main process
│   └── preload.ts       # Preload script for secure IPC
├── src/                 # React application source
├── dist/                # Built React app (after npm run build)
├── dist-electron/       # Built Electron files
└── release/             # Final installers/executables
```

## Development

### Running in Electron Development Mode

```bash
# Start Vite dev server with Electron
npm run dev:electron
```

This will:
- Start the Vite development server
- Launch Electron with hot-reload enabled
- Open DevTools automatically

### Running Web Development Mode (without Electron)

```bash
# Regular Vite dev server
npm run dev
```

## Building for Production

### Build Windows Installer (NSIS)

Creates a full Windows installer with installation wizard:

```bash
npm run build:win
```

Output: `release/1.0.0/InsightVex-1.0.0-x64.exe`

Features:
- Installation wizard
- Desktop and Start Menu shortcuts
- Uninstaller
- Customizable installation directory

### Build Windows Portable

Creates a standalone portable executable (no installation required):

```bash
npm run build:win:portable
```

Output: `release/1.0.0/InsightVex-1.0.0-portable.exe`

Features:
- Single executable file
- No installation required
- Can run from USB drives
- Perfect for testing or distribution

### Build Both Formats

```bash
npm run build:win:all
```

Creates both NSIS installer and portable versions for x64 and x86 (32-bit) architectures.

## Build Options

### electron-builder Configuration

The build configuration is in `package.json` under the `build` section:

```json
{
  "build": {
    "appId": "com.insightvex.app",
    "productName": "InsightVex",
    "win": {
      "target": ["nsis", "portable"],
      "icon": "public/icon-512x512.png"
    }
  }
}
```

### Customization Options

#### Change App Icon

Replace `public/icon-512x512.png` with your custom icon (512x512 PNG recommended).

For Windows, you can also use `.ico` files:
1. Convert PNG to ICO (256x256, 128x128, 64x64, 48x48, 32x32, 16x16)
2. Update `package.json`: `"icon": "build/icon.ico"`

#### Change App Name

Update in `package.json`:
```json
{
  "name": "your-app-name",
  "productName": "Your App Display Name",
  "description": "Your app description"
}
```

#### Change Installation Directory

In `package.json`, modify `nsis` settings:
```json
{
  "nsis": {
    "oneClick": false,
    "allowToChangeInstallationDirectory": true
  }
}
```

## API Configuration for Desktop

Since the desktop app doesn't have a backend proxy like the web version, you need to configure the API endpoint.

### Option 1: Environment Variables

Create `.env.production` in the client folder:
```
VITE_API_URL=http://10.74.53.15:3000
```

### Option 2: Runtime Configuration

Update your API client to detect Electron environment:

```typescript
// src/lib/api.ts
const API_BASE_URL = window.electronAPI
  ? 'http://10.74.53.15:3000'  // Electron
  : '/api';                      // Web (uses proxy)
```

### Option 3: User Configuration File

Allow users to configure the API endpoint in the app settings.

## Troubleshooting

### Build Fails on Windows

1. **Error: "Cannot find module 'electron'"**
   ```bash
   npm install electron --save-dev
   ```

2. **Error: "electron-builder not found"**
   ```bash
   npm install electron-builder --save-dev
   ```

3. **Icon not found error**
   - Ensure `public/icon-512x512.png` exists
   - Or remove the icon line from package.json

### App Won't Launch

1. **White screen or blank window**
   - Check browser console (DevTools: Ctrl+Shift+I)
   - Verify API endpoint is accessible
   - Check `dist-electron/main.js` paths

2. **"Cannot read property 'loadURL' of null"**
   - Make sure `main.ts` is properly compiled
   - Check `dist-electron/` folder exists

3. **CORS errors**
   - Configure your backend to allow Electron app origin
   - Or use a direct API connection without CORS

### Performance Issues

1. **Slow startup**
   - Disable DevTools in production (remove `openDevTools()` from main.ts)
   - Enable code splitting in Vite config

2. **High memory usage**
   - Check for memory leaks in React components
   - Optimize large data rendering (use virtualization)

## Distribution

### Signing the Application (Optional but Recommended)

For production, you should sign your Windows executable:

1. Get a code signing certificate
2. Configure in `package.json`:
```json
{
  "win": {
    "certificateFile": "path/to/certificate.pfx",
    "certificatePassword": "your-password"
  }
}
```

### Auto-Updates (Future Enhancement)

To add auto-update capability:

1. Install electron-updater:
   ```bash
   npm install electron-updater
   ```

2. Configure update server in `electron/main.ts`
3. Add update checking logic

## Build Size Optimization

Current build size: ~150-200 MB (typical for Electron apps)

To reduce size:
1. Remove unused dependencies
2. Enable tree shaking in Vite config
3. Compress assets
4. Use ASAR archives (enabled by default)

## Additional Resources

- [Electron Documentation](https://www.electronjs.org/docs/latest/)
- [electron-builder Documentation](https://www.electron.build/)
- [Vite Plugin Electron](https://github.com/electron-vite/vite-plugin-electron)

## Support

For issues specific to the Electron build, please create an issue on GitHub with:
- Operating system and version
- Node.js version
- Complete error message
- Steps to reproduce

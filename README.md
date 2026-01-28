# TabLock

Basic site blocker and focus extension for Chrome.
Built for my needs, very WIP.

![TabLock preview](preview.png)

## Build Commands

```bash
# Production build
bun run build

# With type checking
bun run build:check
```

## Build Structure

```
dist/
├── *.html          # Entry pages at root (required by manifest)
├── *.js            # Bundled scripts
├── *.css           # Styles (not bundled)
├── *.map           # Source maps for debugging
├── background.js   # Service worker
├── manifest.json   # Extension manifest
├── icons/          # Extension icons
└── chunks/         # Code-split chunks
```

## Load Extension in Chrome

1. `bun run build`
2. Open `chrome://extensions/`
3. Enable "Developer mode"
4. Click "Load unpacked"
5. Select the `dist/` folder

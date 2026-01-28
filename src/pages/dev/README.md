# TabLock Dev Tools

## How to Access

1. Load the extension in Chrome (`chrome://extensions` → Load unpacked → select `dist` folder)
2. Navigate to: `chrome-extension://YOUR_EXTENSION_ID/dev/dev.html`
   - To find your extension ID: Go to `chrome://extensions`, find TabLock, copy the ID below the name

**Quick Access Bookmark:**
Right-click the address bar when on the dev page and bookmark it for easy access.

## Features

### 1. View & Manage Stats
- **View Current Stats** - See all stats including `dailySessions` object
- **Clear All Stats** - Reset everything to zero

### 2. Add Test Activity Data
- **Add Test Data** - Generates 12 weeks of random activity (0-6 sessions per day)
- **Add Session for Today** - Manually increment today's session count

### 3. Quick Pomodoro Settings
Set very short durations for testing without waiting 25 minutes:
- **Set Test Durations** - Enter seconds (e.g., 10 seconds work, 5 seconds break)
- **Reset to Defaults** - Back to 25/5 min

### 4. Pomodoro State
- **View Pomodoro State** - See current timer state, remaining time
- **Reset Pomodoro State** - Stop timer and reset session count

## Testing Workflow

### Test the Activity Chart
1. Click **"Add Test Data"** to generate 12 weeks of random sessions
2. Open the popup → scroll to Activity Chart → verify colored squares appear
3. Hover over squares to see tooltips with dates and session counts

### Test Daily Session Recording
1. Set quick test durations (e.g., 10 seconds work)
2. Open popup → Start pomodoro
3. Wait 10 seconds for completion
4. Check dev tools → **View Current Stats** → verify today's date has `+1` session
5. Check popup → Activity Chart → today should show a colored square

### Debugging Steps
1. **View Current Stats** to see raw data
2. Check `dailySessions` object format: `{ "2024-12-17": 3 }`
3. **View Pomodoro State** to check if timer is actually running
4. Check service worker console (`chrome://extensions` → TabLock → "service worker")
   - Look for: `"Pomodoro completed! Today: 2024-12-17 Sessions: 1"`

## Common Issues

**Issue:** Daily sessions not recording
- Check service worker console for errors
- Verify pomodoro completes (don't stop manually, let it finish)
- Use dev tools to view stats and confirm date format

**Issue:** Activity chart not showing data
- Use dev tools to view stats and check `dailySessions` object exists
- Verify dates are in ISO format: `YYYY-MM-DD`
- Try adding test data to rule out UI issues

**Issue:** Timer doesn't complete
- Check settings (gear icon) for duration values
- Use dev tools to view pomodoro state while running
- Check service worker console for alarm errors

// Content script for showing snooze timer bar on snoozed sites

let snoozeBar: HTMLDivElement | null = null;
let snoozeExpiry: number | null = null;
let updateInterval: number | null = null;

// Initialize on page load
async function init() {
  try {
    console.log('[TabLock] Checking snooze status for:', window.location.href);
    
    // Check if this site is currently snoozed
    const response = await chrome.runtime.sendMessage({ 
      type: 'getSnoozeStatus',
      url: window.location.href 
    });

    console.log('[TabLock] Snooze status response:', response);

    if (response.isSnoozed && response.expiresAt) {
      console.log('[TabLock] Site is snoozed until:', new Date(response.expiresAt));
      showSnoozeBar(response.expiresAt);
    } else {
      console.log('[TabLock] Site is not snoozed');
    }
  } catch (error) {
    console.error('[TabLock] Failed to check snooze status:', error);
  }
}

// Create and show the snooze bar
function showSnoozeBar(expiresAt: number) {
  if (snoozeBar) {
    console.log('[TabLock] Snooze bar already showing');
    return; // Already showing
  }

  console.log('[TabLock] Creating snooze bar, expires at:', new Date(expiresAt));
  snoozeExpiry = expiresAt;

  // Create container
  snoozeBar = document.createElement('div');
  snoozeBar.id = 'tablock-snooze-bar';
  snoozeBar.style.cssText = `
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    height: 3px;
    background-color: rgba(16, 185, 129, 0.2);
    z-index: 2147483647;
    pointer-events: none;
  `;

  // Create progress bar
  const progress = document.createElement('div');
  progress.id = 'tablock-snooze-progress';
  progress.style.cssText = `
    height: 100%;
    background: linear-gradient(90deg, #10b981, #059669);
    transition: width 0.3s ease-out;
    width: 100%;
  `;

  snoozeBar.appendChild(progress);
  
  // Ensure document.body exists before appending
  if (document.body) {
    console.log('[TabLock] document.body exists, appending now');
    document.body.appendChild(snoozeBar);
    console.log('[TabLock] Snooze bar added to DOM');
  } else {
    console.log('[TabLock] document.body not ready, waiting for DOMContentLoaded');
    document.addEventListener('DOMContentLoaded', () => {
      console.log('[TabLock] DOMContentLoaded fired, appending snooze bar');
      if (document.body && snoozeBar) {
        document.body.appendChild(snoozeBar);
        console.log('[TabLock] Snooze bar added to DOM');
      } else {
        console.error('[TabLock] Still no document.body after DOMContentLoaded!');
      }
    });
  }

  // Start updating
  updateSnoozeBar();
  updateInterval = window.setInterval(updateSnoozeBar, 100);
}

// Update the progress bar width
function updateSnoozeBar() {
  if (!snoozeBar || !snoozeExpiry) return;

  const progress = snoozeBar.querySelector('#tablock-snooze-progress') as HTMLDivElement;
  if (!progress) return;

  const now = Date.now();
  const remaining = snoozeExpiry - now;

  if (remaining <= 0) {
    // Snooze expired
    removeSnoozeBar();
    // The background script will handle reblocking
    return;
  }

  // Calculate percentage remaining (assuming 10 min default)
  const totalDuration = 10 * 60 * 1000; // 10 minutes
  const percentage = Math.max(0, Math.min(100, (remaining / totalDuration) * 100));
  
  progress.style.width = `${percentage}%`;
}

// Remove the snooze bar
function removeSnoozeBar() {
  if (updateInterval) {
    clearInterval(updateInterval);
    updateInterval = null;
  }

  if (snoozeBar) {
    snoozeBar.remove();
    snoozeBar = null;
  }

  snoozeExpiry = null;
}

// Listen for messages from background script
chrome.runtime.onMessage.addListener((message) => {
  console.log('[TabLock] Content script received message:', message);
  
  if (message.type === 'snoozeStarted' && message.expiresAt) {
    console.log('[TabLock] Snooze started, showing bar');
    showSnoozeBar(message.expiresAt);
  } else if (message.type === 'snoozeExpired') {
    console.log('[TabLock] Snooze expired, removing bar');
    removeSnoozeBar();
  }
});

// Initialize when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}

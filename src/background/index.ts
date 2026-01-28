// TabLock Background Service Worker
// Handles tab blocking, focus mode, and Pomodoro timer

// Initialize default settings
const DEFAULT_SETTINGS = {
  blockedSites: [],
  focusMode: false,
  pomodoroEnabled: false,
  pomodoroWorkDuration: 25, // minutes
  pomodoroBreakDuration: 5, // minutes
  pomodoroLongBreakDuration: 15, // minutes
  pomodoroSessionsUntilLongBreak: 4,
  allowDirectLinks: false,
  directLinkExceptions: [], // Sites that allow direct links but block base paths
  blockingBehavior: "always", // 'always' or 'focus-only'
  stats: {
    blockedAttempts: 0,
    timeInFocus: 0,
    pomodoroSessionsCompleted: 0,
    dailySessions: {},
  },
};

// State management
let currentPomodoroState = {
  active: false,
  type: "work", // 'work', 'break', 'longBreak'
  sessionsCompleted: 0,
  endTime: null,
};

// Snooze tracking
let snoozedSites: Map<string, number> = new Map(); // site -> expiry timestamp

// Initialize storage on install
chrome.runtime.onInstalled.addListener(async () => {
  const stored = await chrome.storage.sync.get(DEFAULT_SETTINGS);
  await chrome.storage.sync.set(stored);
  console.log("TabLock initialized");
});

// Listen for tab updates
chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
  if (changeInfo.status === "loading" && tab.url) {
    await checkAndBlockTab(tabId, tab.url);
  }
});

// Listen for navigation events
chrome.webNavigation.onBeforeNavigate.addListener(async (details) => {
  if (details.frameId === 0) {
    // Main frame only
    await checkAndBlockTab(details.tabId, details.url);
  }
});

// Core blocking logic
async function checkAndBlockTab(tabId, url) {
  try {
    const settings = await chrome.storage.sync.get([
      "blockedSites",
      "focusMode",
      "allowDirectLinks",
      "directLinkExceptions",
      "blockingBehavior",
      "stats",
    ]);

    const blockedSites = settings.blockedSites || [];
    const focusMode = settings.focusMode || false;
    const allowDirectLinks = settings.allowDirectLinks || false;
    const directLinkExceptions = settings.directLinkExceptions || [];
    const blockingBehavior = settings.blockingBehavior || "always";

    // Parse URL
    let hostname, pathname;
    try {
      const urlObj = new URL(url);
      hostname = urlObj.hostname;
      pathname = urlObj.pathname;
    } catch (e) {
      return; // Invalid URL, skip
    }

    // Clean hostname for comparison
    const cleanHostname = hostname.replace(/^www\./, "");

    // Check if site is snoozed
    const now = Date.now();
    for (const [site, expiry] of snoozedSites.entries()) {
      if (expiry < now) {
        snoozedSites.delete(site);
      } else if (matchesSite(hostname, site)) {
        console.log("Site is snoozed:", site, "until", new Date(expiry));
        return; // Site is snoozed, don't block
      }
    }

    // Check if we're in a break period (auto-unblock)
    const isOnBreak =
      currentPomodoroState.active &&
      (currentPomodoroState.type === "break" ||
        currentPomodoroState.type === "longBreak");

    if (isOnBreak) {
      console.log("On break - not blocking");
      return; // Don't block during breaks
    }

    // Check blocking behavior setting
    if (blockingBehavior === "focus-only") {
      // Only block if Pomodoro work session is active
      if (
        !currentPomodoroState.active ||
        currentPomodoroState.type !== "work"
      ) {
        console.log("Focus-only mode: timer not active, not blocking");
        return; // Don't block outside of work sessions
      }
    }

    // Check if site should be blocked
    let shouldBlock = false;
    let blockReason = "";

    // Check regular blocked sites
    for (const site of blockedSites) {
      if (matchesSite(hostname, site)) {
        shouldBlock = true;
        blockReason = `${site} is in your blocked list`;
        break;
      }
    }

    // Check direct link exceptions
    if (allowDirectLinks && !shouldBlock) {
      for (const exception of directLinkExceptions) {
        if (matchesSite(hostname, exception)) {
          // Allow direct links (non-base paths) but block base path
          if (isBasePath(pathname)) {
            shouldBlock = true;
            blockReason = `Base path of ${exception} is blocked (direct links only)`;
          }
          break;
        }
      }
    }

    // Block if in focus mode (whitelist logic could be added here)
    if (focusMode && !shouldBlock) {
      // For now, focus mode doesn't add additional blocking
      // Could add whitelist feature here in the future
    }

    // Perform blocking action
    if (shouldBlock) {
      await blockTab(tabId, url, blockReason);

      // Update stats
      const stats = settings.stats || DEFAULT_SETTINGS.stats;
      stats.blockedAttempts = (stats.blockedAttempts || 0) + 1;
      await chrome.storage.sync.set({ stats });
    }
  } catch (error) {
    console.error("Error in checkAndBlockTab:", error);
  }
}

// Helper: Match hostname against site pattern
function matchesSite(hostname, pattern) {
  // Remove protocol if present
  pattern = pattern.replace(/^https?:\/\//, "").replace(/^www\./, "");
  hostname = hostname.replace(/^www\./, "");

  // Exact match
  if (hostname === pattern) return true;

  // Subdomain match
  if (hostname.endsWith("." + pattern)) return true;

  // Pattern contains wildcard
  if (pattern.includes("*")) {
    const regex = new RegExp("^" + pattern.replace(/\*/g, ".*") + "$");
    return regex.test(hostname);
  }

  return false;
}

// Helper: Check if pathname is a base path
function isBasePath(pathname) {
  // Consider /, /index, /index.html, etc. as base paths
  const basePaths = ["/", "/index", "/index.html", "/home", "/index.php"];
  return basePaths.includes(pathname) || pathname === "";
}

// Block tab by redirecting to blocked page
async function blockTab(tabId, url, reason) {
  const blockedPageUrl =
    chrome.runtime.getURL("src/pages/blocked/blocked.html") +
    `?url=${encodeURIComponent(url)}&reason=${encodeURIComponent(reason)}`;

  try {
    await chrome.tabs.update(tabId, { url: blockedPageUrl });
  } catch (error) {
    console.error("Error blocking tab:", error);
  }
}

// Pomodoro Timer Management
chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === "pomodoroTimer") {
    await handlePomodoroComplete();
  } else if (alarm.name.startsWith("snooze-")) {
    const hostname = alarm.name.replace("snooze-", "");
    snoozedSites.delete(hostname);

    // Notify all tabs that match this hostname
    try {
      const tabs = await chrome.tabs.query({});
      for (const tab of tabs) {
        if (tab.url && tab.id) {
          try {
            const tabUrl = new URL(tab.url);
            if (matchesSite(tabUrl.hostname, hostname)) {
              chrome.tabs
                .sendMessage(tab.id, {
                  type: "snoozeExpired",
                })
                .catch(() => {}); // Ignore errors
            }
          } catch (e) {
            // Invalid URL, skip
          }
        }
      }
    } catch (error) {
      console.error("Error notifying tabs of snooze expiry:", error);
    }
  }
});

async function startPomodoro(type = "work") {
  const settings = await chrome.storage.sync.get([
    "pomodoroWorkDuration",
    "pomodoroBreakDuration",
    "pomodoroLongBreakDuration",
    "pomodoroSessionsUntilLongBreak",
  ]);

  let duration;
  if (type === "work") {
    duration = (settings.pomodoroWorkDuration || 25) * 60 * 1000;
  } else if (type === "break") {
    duration = (settings.pomodoroBreakDuration || 5) * 60 * 1000;
  } else if (type === "longBreak") {
    duration = (settings.pomodoroLongBreakDuration || 15) * 60 * 1000;
  }

  currentPomodoroState = {
    active: true,
    type,
    sessionsCompleted: currentPomodoroState.sessionsCompleted,
    endTime: Date.now() + duration,
  };

  // Set alarm
  chrome.alarms.create("pomodoroTimer", { when: Date.now() + duration });

  // Save state
  await chrome.storage.local.set({ pomodoroState: currentPomodoroState });

  // Notify
  sendPomodoroUpdate();
}

async function stopPomodoro() {
  chrome.alarms.clear("pomodoroTimer");
  currentPomodoroState = {
    active: false,
    type: "work",
    sessionsCompleted: currentPomodoroState.sessionsCompleted,
    endTime: null,
  };
  await chrome.storage.local.set({ pomodoroState: currentPomodoroState });
  sendPomodoroUpdate();
}

async function handlePomodoroComplete() {
  const settings = await chrome.storage.sync.get([
    "pomodoroSessionsUntilLongBreak",
    "stats",
  ]);

  if (currentPomodoroState.type === "work") {
    currentPomodoroState.sessionsCompleted++;

    // Update stats
    const stats = settings.stats || DEFAULT_SETTINGS.stats;
    stats.pomodoroSessionsCompleted =
      (stats.pomodoroSessionsCompleted || 0) + 1;

    // Update daily sessions
    if (!stats.dailySessions) {
      stats.dailySessions = {};
    }
    const today = new Date().toISOString().split("T")[0];
    stats.dailySessions[today] = (stats.dailySessions[today] || 0) + 1;

    await chrome.storage.sync.set({ stats });

    // Determine next phase
    const sessionsUntilLongBreak = settings.pomodoroSessionsUntilLongBreak || 4;
    if (currentPomodoroState.sessionsCompleted % sessionsUntilLongBreak === 0) {
      await startPomodoro("longBreak");
    } else {
      await startPomodoro("break");
    }

    // Show notification
    chrome.notifications.create({
      type: "basic",
      iconUrl: "icons/icon128.png",
      title: "Pomodoro Complete!",
      message: "Great work! Time for a break.",
      priority: 2,
    });
  } else {
    // Break complete, back to work
    currentPomodoroState.active = false;
    await chrome.storage.local.set({ pomodoroState: currentPomodoroState });

    chrome.notifications.create({
      type: "basic",
      iconUrl: "icons/icon128.png",
      title: "Break Complete!",
      message: "Ready to focus again?",
      priority: 2,
    });

    sendPomodoroUpdate();
  }
}

async function sendPomodoroUpdate() {
  // Send message to popup if open
  chrome.runtime
    .sendMessage({
      type: "pomodoroUpdate",
      state: currentPomodoroState,
    })
    .catch(() => {}); // Ignore errors if popup is closed

  // Broadcast to all tabs (especially blocked pages)
  try {
    const tabs = await chrome.tabs.query({});
    for (const tab of tabs) {
      if (tab.id) {
        chrome.tabs
          .sendMessage(tab.id, {
            type: "pomodoroUpdate",
            state: currentPomodoroState,
          })
          .catch(() => {}); // Ignore errors if content script not loaded
      }
    }
  } catch (error) {
    // Tabs API might not be available in all contexts
  }
}

// Message handling
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "startPomodoro") {
    startPomodoro("work").then(() => sendResponse({ success: true }));
    return true;
  } else if (message.type === "stopPomodoro") {
    stopPomodoro().then(() => sendResponse({ success: true }));
    return true;
  } else if (message.type === "getPomodoroState") {
    sendResponse({ state: currentPomodoroState });
    return true;
  } else if (message.type === "snoozeSite") {
    (async () => {
      const { url, duration } = message;
      try {
        const urlObj = new URL(url);
        const hostname = urlObj.hostname.replace(/^www\./, "");
        const expiry = Date.now() + duration;
        snoozedSites.set(hostname, expiry);

        // Set an alarm to clean up when snooze expires
        chrome.alarms.create(`snooze-${hostname}`, { when: expiry });

        // Notify all tabs that match this hostname
        const tabs = await chrome.tabs.query({});
        for (const tab of tabs) {
          if (tab.url && tab.id) {
            try {
              const tabUrl = new URL(tab.url);
              if (matchesSite(tabUrl.hostname, hostname)) {
                chrome.tabs
                  .sendMessage(tab.id, {
                    type: "snoozeStarted",
                    expiresAt: expiry,
                  })
                  .catch(() => {}); // Ignore errors
              }
            } catch (e) {
              // Invalid URL, skip
            }
          }
        }

        sendResponse({ success: true });
      } catch (error) {
        sendResponse({ success: false, error: error.message });
      }
    })();
    return true;
  } else if (message.type === "getSnoozeStatus") {
    (async () => {
      const { url } = message;
      console.log("[TabLock] getSnoozeStatus for:", url);
      console.log(
        "[TabLock] Currently snoozed sites:",
        Array.from(snoozedSites.entries())
      );

      try {
        const urlObj = new URL(url);
        const hostname = urlObj.hostname.replace(/^www\./, "");

        console.log("[TabLock] Checking hostname:", hostname);

        // Check if snoozed
        const now = Date.now();
        for (const [site, expiry] of snoozedSites.entries()) {
          console.log(
            "[TabLock] Comparing",
            hostname,
            "with",
            site,
            "match:",
            matchesSite(hostname, site)
          );

          if (matchesSite(hostname, site)) {
            if (expiry > now) {
              console.log("[TabLock] Site is snoozed until:", new Date(expiry));
              sendResponse({ isSnoozed: true, expiresAt: expiry });
              return;
            } else {
              console.log("[TabLock] Snooze expired, removing");
              snoozedSites.delete(site);
            }
          }
        }

        console.log("[TabLock] Site is not snoozed");
        sendResponse({ isSnoozed: false });
      } catch (error) {
        console.error("[TabLock] Error checking snooze status:", error);
        sendResponse({ isSnoozed: false, error: error.message });
      }
    })();
    return true;
  } else if (message.type === "toggleFocusMode") {
    chrome.storage.sync.get(["focusMode"], (result) => {
      const newState = !result.focusMode;
      chrome.storage.sync.set({ focusMode: newState }, () => {
        sendResponse({ focusMode: newState });
      });
    });
    return true;
  }
});

// Load saved Pomodoro state on startup
chrome.storage.local.get(["pomodoroState"], (result) => {
  if (result.pomodoroState) {
    currentPomodoroState = result.pomodoroState;

    // Resume timer if it was active
    if (currentPomodoroState.active && currentPomodoroState.endTime) {
      const remaining = currentPomodoroState.endTime - Date.now();
      if (remaining > 0) {
        chrome.alarms.create("pomodoroTimer", {
          when: currentPomodoroState.endTime,
        });
      } else {
        handlePomodoroComplete();
      }
    }
  }
});

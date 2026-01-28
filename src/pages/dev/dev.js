// TabLock Dev Tools

function log(elementId, message, isError = false) {
  const output = document.getElementById(elementId);
  output.style.display = 'block';
  output.innerHTML = message;
  output.className = 'output ' + (isError ? 'error' : 'success');
}

// View current stats
async function viewStats() {
  try {
    const data = await chrome.storage.sync.get(['stats']);
    const stats = data.stats || {};
    log('stats-output', JSON.stringify(stats, null, 2));
  } catch (error) {
    log('stats-output', 'Error: ' + error.message, true);
  }
}

// Clear all stats
async function clearStats() {
  if (!confirm('Clear all stats? This cannot be undone.')) return;
  
  try {
    await chrome.storage.sync.set({
      stats: {
        blockedAttempts: 0,
        pomodoroSessionsCompleted: 0,
        timeInFocus: 0,
        dailySessions: {}
      }
    });
    log('stats-output', 'Stats cleared successfully!');
    setTimeout(viewStats, 500);
  } catch (error) {
    log('stats-output', 'Error: ' + error.message, true);
  }
}

// Add test activity data
async function addTestData() {
  try {
    const data = await chrome.storage.sync.get(['stats']);
    const stats = data.stats || {
      blockedAttempts: 0,
      pomodoroSessionsCompleted: 0,
      timeInFocus: 0,
      dailySessions: {}
    };

    // Generate 12 weeks of random data
    const dailySessions = {};
    const today = new Date();
    
    for (let i = 0; i < 84; i++) { // 12 weeks = 84 days
      const date = new Date(today);
      date.setDate(date.getDate() - i);
      const dateStr = date.toISOString().split('T')[0];
      
      // Random sessions (0-6, with bias toward lower numbers)
      const sessions = Math.floor(Math.random() * Math.random() * 7);
      if (sessions > 0) {
        dailySessions[dateStr] = sessions;
      }
    }

    stats.dailySessions = dailySessions;
    stats.pomodoroSessionsCompleted = Object.values(dailySessions).reduce((a, b) => a + b, 0);
    
    await chrome.storage.sync.set({ stats });
    
    log('test-output', `Test data added!\n\nTotal days with activity: ${Object.keys(dailySessions).length}\nTotal sessions: ${stats.pomodoroSessionsCompleted}\n\nSample data:\n${JSON.stringify(Object.entries(dailySessions).slice(0, 10), null, 2)}`);
  } catch (error) {
    log('test-output', 'Error: ' + error.message, true);
  }
}

// Add session for today
async function addTodaySession() {
  try {
    const data = await chrome.storage.sync.get(['stats']);
    const stats = data.stats || {
      blockedAttempts: 0,
      pomodoroSessionsCompleted: 0,
      timeInFocus: 0,
      dailySessions: {}
    };

    if (!stats.dailySessions) {
      stats.dailySessions = {};
    }

    const today = new Date().toISOString().split('T')[0];
    stats.dailySessions[today] = (stats.dailySessions[today] || 0) + 1;
    stats.pomodoroSessionsCompleted = (stats.pomodoroSessionsCompleted || 0) + 1;
    
    await chrome.storage.sync.set({ stats });
    
    log('test-output', `Added 1 session for today (${today})!\nTotal today: ${stats.dailySessions[today]}`);
  } catch (error) {
    log('test-output', 'Error: ' + error.message, true);
  }
}

// Set test durations (in seconds for testing)
async function setTestDurations() {
  try {
    const workSeconds = parseInt(document.getElementById('work-duration').value);
    const breakSeconds = parseInt(document.getElementById('break-duration').value);
    
    if (!workSeconds || !breakSeconds || workSeconds < 1 || breakSeconds < 1) {
      log('duration-output', 'Please enter valid durations (minimum 1 second)', true);
      return;
    }

    // Convert seconds to minutes (stored as minutes in settings)
    const workMinutes = workSeconds / 60;
    const breakMinutes = breakSeconds / 60;
    
    await chrome.storage.sync.set({
      pomodoroWorkDuration: workMinutes,
      pomodoroBreakDuration: breakMinutes
    });
    
    log('duration-output', `Test durations set!\nWork: ${workSeconds}s (${workMinutes.toFixed(2)} min)\nBreak: ${breakSeconds}s (${breakMinutes.toFixed(2)} min)\n\nNote: You may need to restart any active timer for changes to take effect.`);
  } catch (error) {
    log('duration-output', 'Error: ' + error.message, true);
  }
}

// Reset to default durations
async function resetDurations() {
  try {
    await chrome.storage.sync.set({
      pomodoroWorkDuration: 25,
      pomodoroBreakDuration: 5,
      pomodoroLongBreakDuration: 15
    });
    
    log('duration-output', 'Durations reset to defaults!\nWork: 25 min\nBreak: 5 min\nLong Break: 15 min');
  } catch (error) {
    log('duration-output', 'Error: ' + error.message, true);
  }
}

// View pomodoro state
async function viewPomodoroState() {
  try {
    const response = await chrome.runtime.sendMessage({ type: 'getPomodoroState' });
    const state = response.state;
    
    let output = JSON.stringify(state, null, 2);
    
    if (state.active && state.endTime) {
      const remaining = state.endTime - Date.now();
      const minutes = Math.floor(remaining / 60000);
      const seconds = Math.floor((remaining % 60000) / 1000);
      output += `\n\nTime remaining: ${minutes}:${seconds.toString().padStart(2, '0')}`;
    }
    
    log('pomodoro-output', output);
  } catch (error) {
    log('pomodoro-output', 'Error: ' + error.message, true);
  }
}

// Reset pomodoro state
async function resetPomodoroState() {
  try {
    await chrome.runtime.sendMessage({ type: 'stopPomodoro' });
    await chrome.storage.local.set({
      pomodoroState: {
        active: false,
        type: 'work',
        sessionsCompleted: 0,
        endTime: null
      }
    });
    
    log('pomodoro-output', 'Pomodoro state reset!');
    setTimeout(viewPomodoroState, 500);
  } catch (error) {
    log('pomodoro-output', 'Error: ' + error.message, true);
  }
}

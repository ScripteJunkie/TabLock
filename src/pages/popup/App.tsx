import React, { useState, useEffect, useCallback } from "react";
import {
  IoShieldCheckmarkOutline,
  IoSettingsOutline,
  IoTimerOutline,
  IoAddCircleOutline,
  IoCloseCircle,
  IoPlayCircle,
  IoStopCircle,
  IoFlameOutline,
  IoCheckmarkCircle,
} from "react-icons/io5";
import type { Stats, PomodoroState } from "../../types";
import ActivityChart from "../../components/ActivityChart";
import "../../components/ActivityChart.css";
import icon from "../../../icons/icon128.png";
import "./styles.css";

interface AppState {
  focusMode: boolean;
  blockedSites: string[];
  stats: Stats;
  pomodoroState: PomodoroState;
  newSiteInput: string;
  timeRemaining: string;
  timerProgress: number;
  workDuration: number;
  breakDuration: number;
  longBreakDuration: number;
}

function App() {
  const [state, setState] = useState<AppState>({
    focusMode: false,
    blockedSites: [],
    stats: { blockedAttempts: 0, pomodoroSessionsCompleted: 0 },
    pomodoroState: {
      active: false,
      type: "work",
      startTime: 0,
      endTime: 0,
      sessionsCompleted: 0,
    },
    newSiteInput: "",
    timeRemaining: "25:00",
    timerProgress: 0,
    workDuration: 25,
    breakDuration: 5,
    longBreakDuration: 15,
  });

  // Load initial data
  useEffect(() => {
    loadData();

    // Listen for pomodoro updates
    const listener = (message: any) => {
      if (message.type === "pomodoroUpdate") {
        setState((prev) => ({ ...prev, pomodoroState: message.state }));
      }
    };
    chrome.runtime.onMessage.addListener(listener);

    return () => chrome.runtime.onMessage.removeListener(listener);
  }, []);

  // Timer display updater
  useEffect(() => {
    if (!state.pomodoroState.active) {
      setState((prev) => ({ ...prev, timerProgress: 0 }));
      return;
    }

    const interval = setInterval(() => {
      const remaining = state.pomodoroState.endTime - Date.now();
      if (remaining <= 0) {
        loadPomodoroState();
        return;
      }

      const minutes = Math.floor(remaining / 60000);
      const seconds = Math.floor((remaining % 60000) / 1000);

      // Calculate progress using actual settings
      let totalMinutes = state.workDuration;
      if (state.pomodoroState.type === "break") {
        totalMinutes = state.breakDuration;
      } else if (state.pomodoroState.type === "longBreak") {
        totalMinutes = state.longBreakDuration;
      }

      const totalMs = totalMinutes * 60 * 1000;
      const elapsedMs = totalMs - remaining;
      const progress = Math.max(0, Math.min(100, (elapsedMs / totalMs) * 100));

      setState((prev) => ({
        ...prev,
        timeRemaining: `${minutes.toString().padStart(2, "0")}:${seconds
          .toString()
          .padStart(2, "0")}`,
        timerProgress: progress,
      }));
    }, 100);

    return () => clearInterval(interval);
  }, [
    state.pomodoroState.active,
    state.pomodoroState.endTime,
    state.pomodoroState.type,
    state.workDuration,
    state.breakDuration,
    state.longBreakDuration,
  ]);

  const loadData = async () => {
    const data = await chrome.storage.sync.get([
      "focusMode",
      "blockedSites",
      "stats",
      "pomodoroWorkDuration",
      "pomodoroBreakDuration",
      "pomodoroLongBreakDuration",
    ]);
    const pomodoroState = await loadPomodoroState();

    setState((prev) => ({
      ...prev,
      focusMode: data.focusMode || false,
      blockedSites: data.blockedSites || [],
      stats: data.stats || { blockedAttempts: 0, pomodoroSessionsCompleted: 0 },
      pomodoroState,
      workDuration: data.pomodoroWorkDuration || 25,
      breakDuration: data.pomodoroBreakDuration || 5,
      longBreakDuration: data.pomodoroLongBreakDuration || 15,
    }));
  };

  const loadPomodoroState = async (): Promise<PomodoroState> => {
    const response = await chrome.runtime.sendMessage({
      type: "getPomodoroState",
    });
    const newState = response.state;

    setState((prev) => ({ ...prev, pomodoroState: newState }));

    if (!newState.active) {
      const settings = await chrome.storage.sync.get(["pomodoroWorkDuration"]);
      const duration = settings.pomodoroWorkDuration || 25;
      setState((prev) => ({ ...prev, timeRemaining: `${duration}:00` }));
    }

    return newState;
  };

  const toggleFocusMode = async () => {
    const newValue = !state.focusMode;
    await chrome.storage.sync.set({ focusMode: newValue });
    setState((prev) => ({ ...prev, focusMode: newValue }));
  };

  const addSite = async () => {
    let site = state.newSiteInput.trim();
    if (!site) return;

    // Clean up input
    site = site
      .replace(/^https?:\/\//, "")
      .replace(/^www\./, "")
      .replace(/\/.*$/, "");
    if (!site) return;

    if (state.blockedSites.includes(site)) return;

    const newSites = [...state.blockedSites, site];
    await chrome.storage.sync.set({ blockedSites: newSites });
    setState((prev) => ({ ...prev, blockedSites: newSites, newSiteInput: "" }));
  };

  const removeSite = async (site: string) => {
    const newSites = state.blockedSites.filter((s) => s !== site);
    await chrome.storage.sync.set({ blockedSites: newSites });
    setState((prev) => ({ ...prev, blockedSites: newSites }));
  };

  const blockCurrentSite = async () => {
    const [tab] = await chrome.tabs.query({
      active: true,
      currentWindow: true,
    });
    if (!tab?.url) return;

    try {
      const url = new URL(tab.url);
      if (url.protocol === "chrome:" || url.protocol === "chrome-extension:")
        return;

      const hostname = url.hostname.replace(/^www\./, "");
      if (state.blockedSites.includes(hostname)) return;

      const newSites = [...state.blockedSites, hostname];
      await chrome.storage.sync.set({ blockedSites: newSites });
      setState((prev) => ({ ...prev, blockedSites: newSites }));

      await chrome.tabs.remove(tab.id!);
    } catch (error) {
      console.error(error);
    }
  };

  const startPomodoro = async () => {
    await chrome.runtime.sendMessage({ type: "startPomodoro" });
    await loadPomodoroState();
  };

  const stopPomodoro = async () => {
    await chrome.runtime.sendMessage({ type: "stopPomodoro" });
    await loadPomodoroState();
  };

  const openSettings = () => {
    chrome.runtime.openOptionsPage();
  };

  const getPomodoroLabel = () => {
    if (!state.pomodoroState.active) return "Ready to focus";
    if (state.pomodoroState.type === "work") return "Focus session";
    if (state.pomodoroState.type === "break") return "Short break";
    return "Long break";
  };

  const getTodaySessions = () => {
    const today = new Date().toISOString().split("T")[0];
    return state.stats.dailySessions?.[today] || 0;
  };

  return (
    <div className="app">
      {/* Compact Header */}
      <header className="header">
        <div className="logo">
          <img src={icon} alt="TabLock Logo" className="logo-icon" />
          <span className="logo-text">TabLock</span>
        </div>
        <button className="icon-btn" onClick={openSettings} title="Settings">
          <IoSettingsOutline size={18} />
        </button>
      </header>

      {/* Hero Timer Section */}
      <div className="timer-hero">
        <div className="timer-ring-container">
          <svg className="timer-ring" viewBox="0 0 120 120">
            <circle className="timer-ring-bg" cx="60" cy="60" r="54" />
            <circle
              className="timer-ring-progress"
              cx="60"
              cy="60"
              r="54"
              style={{
                strokeDashoffset: 339.3 - (339.3 * state.timerProgress) / 100,
              }}
            />
          </svg>
          <div className="timer-content">
            <div className="timer-time">{state.timeRemaining}</div>
            <div className="timer-label">{getPomodoroLabel()}</div>
          </div>
        </div>

        <div className="timer-controls">
          {!state.pomodoroState.active ? (
            <button className="btn-hero" onClick={startPomodoro}>
              <IoPlayCircle size={20} />
              Start Focus
            </button>
          ) : (
            <button className="btn-hero btn-hero-stop" onClick={stopPomodoro}>
              <IoStopCircle size={20} />
              Stop
            </button>
          )}
        </div>
      </div>

      {/* Quick Stats Bar */}
      <div className="quick-stats">
        <div className="quick-stat">
          <IoFlameOutline size={16} />
          <span className="quick-stat-value">{getTodaySessions()}</span>
          <span className="quick-stat-label">today</span>
        </div>
        <div className="quick-stat-divider" />
        <div className="quick-stat">
          <IoCheckmarkCircle size={16} />
          <span className="quick-stat-value">
            {state.stats.blockedAttempts || 0}
          </span>
          <span className="quick-stat-label">blocked</span>
        </div>
        <div className="quick-stat-divider" />
        <div className="quick-stat">
          <IoTimerOutline size={16} />
          <span className="quick-stat-value">
            {state.pomodoroState.sessionsCompleted}
          </span>
          <span className="quick-stat-label">streak</span>
        </div>
      </div>

      {/* Add Site Section */}
      <div className="section">
        <div className="input-group-hero">
          <input
            type="text"
            className="input-hero"
            placeholder="Block a site (e.g. reddit.com)"
            value={state.newSiteInput}
            onChange={(e) =>
              setState((prev) => ({ ...prev, newSiteInput: e.target.value }))
            }
            onKeyPress={(e) => e.key === "Enter" && addSite()}
          />
          <button className="btn-add" onClick={addSite}>
            <IoAddCircleOutline size={20} />
          </button>
        </div>

        <button className="link-btn" onClick={blockCurrentSite}>
          Block current tab
        </button>
      </div>

      {/* Blocked Sites List */}
      <div className="section">
        <div className="section-header">
          <h3 className="section-title">Blocked Sites</h3>
          <span className="badge-inline">{state.blockedSites.length}</span>
        </div>

        {state.blockedSites.length === 0 ? (
          <div className="empty-state">
            <IoShieldCheckmarkOutline size={32} />
            <p>No sites blocked yet</p>
            <span className="empty-hint">Add your first distraction above</span>
          </div>
        ) : (
          <div className="sites-list-new">
            {state.blockedSites.map((site) => (
              <div key={site} className="site-item-new">
                <span className="site-name-new">{site}</span>
                <button
                  className="site-remove-new"
                  onClick={() => removeSite(site)}
                  title="Remove"
                >
                  <IoCloseCircle size={16} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Activity Chart */}
      <div className="section">
        <h3 className="section-title">Activity</h3>
        <ActivityChart
          dailySessions={state.stats.dailySessions || {}}
          weeks={12}
        />
      </div>
    </div>
  );
}

export default App;

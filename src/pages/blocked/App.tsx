import React, { useEffect, useState } from "react";
import {
  IoShieldCheckmarkOutline,
  IoTimeOutline,
  IoPlayCircle,
  IoStopCircle,
} from "react-icons/io5";
import type { PomodoroState, Stats } from "../../types";
import ActivityChart from "../../components/ActivityChart";
import "../../components/ActivityChart.css";
import "./styles.css";

function BlockedApp() {
  const [site, setSite] = useState("");
  const [quote, setQuote] = useState("");
  const [pomodoroState, setPomodoroState] = useState<PomodoroState | null>(
    null
  );
  const [timeRemaining, setTimeRemaining] = useState("");
  const [stats, setStats] = useState<Stats>({
    blockedAttempts: 0,
    pomodoroSessionsCompleted: 0,
    timeInFocus: 0,
    dailySessions: {},
  });

  const quotes = [
    "Focus on what matters",
    "Your future self will thank you",
    "Deep work requires deep focus",
    "Discipline equals freedom",
    "Every distraction is a choice",
    "Progress over perfection",
    "Stay present, stay focused",
    "The work you avoid today becomes tomorrow's burden",
  ];

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const blockedSite = params.get("url") || "this site";
    setSite(blockedSite);
    setQuote(quotes[Math.floor(Math.random() * quotes.length)]);

    loadPomodoroState();
    loadStats();

    // Listen for timer updates from background
    const messageListener = (message: any) => {
      if (message.type === "pomodoroUpdate") {
        setPomodoroState(message.state);
        loadStats(); // Reload stats when timer updates
      }
    };

    chrome.runtime.onMessage.addListener(messageListener);

    return () => {
      chrome.runtime.onMessage.removeListener(messageListener);
    };
  }, []);

  useEffect(() => {
    if (!pomodoroState?.active) return;

    const interval = setInterval(() => {
      const remaining = pomodoroState.endTime - Date.now();
      if (remaining <= 0) {
        loadPomodoroState();
        return;
      }

      const minutes = Math.floor(remaining / 60000);
      const seconds = Math.floor((remaining % 60000) / 1000);
      setTimeRemaining(
        `${minutes.toString().padStart(2, "0")}:${seconds
          .toString()
          .padStart(2, "0")}`
      );
    }, 100);

    return () => clearInterval(interval);
  }, [pomodoroState?.active, pomodoroState?.endTime]);

  const loadPomodoroState = async () => {
    try {
      const response = await chrome.runtime.sendMessage({
        type: "getPomodoroState",
      });
      setPomodoroState(response.state);

      if (!response.state.active) {
        const settings = await chrome.storage.sync.get([
          "pomodoroWorkDuration",
        ]);
        const duration = settings.pomodoroWorkDuration || 25;
        setTimeRemaining(`${duration}:00`);
      }
    } catch (error) {
      console.error("Failed to load pomodoro state:", error);
    }
  };

  const loadStats = async () => {
    try {
      const data = await chrome.storage.sync.get(["stats"]);
      if (data.stats) {
        setStats(data.stats);
      }
    } catch (error) {
      console.error("Failed to load stats:", error);
    }
  };

  const startPomodoro = async () => {
    await chrome.runtime.sendMessage({ type: "startPomodoro" });
  };

  const stopPomodoro = async () => {
    await chrome.runtime.sendMessage({ type: "stopPomodoro" });
  };

  const getPomodoroLabel = () => {
    if (!pomodoroState?.active) return "Not running";
    if (pomodoroState.type === "work") return "Focus session";
    if (pomodoroState.type === "break") return "Short break";
    return "Long break";
  };

  const snoozeSite = async () => {
    try {
      // Extract the original URL from the query params
      const params = new URLSearchParams(window.location.search);
      const originalUrl = params.get("url");

      if (!originalUrl) {
        console.error("No original URL found");
        return;
      }

      // Send snooze message to background
      const response = await chrome.runtime.sendMessage({
        type: "snoozeSite",
        url: originalUrl,
        duration: 10 * 60 * 1000, // 10 minutes in ms
      });

      if (response.success) {
        // Navigate to the original site
        window.location.href = originalUrl;
      } else {
        console.error("Failed to snooze:", response.error);
      }
    } catch (error) {
      console.error("Failed to snooze site:", error);
    }
  };

  return (
    <div className="blocked-app">
      <div className="blocked-container">
        <div className="icon-circle">
          <IoShieldCheckmarkOutline size={40} />
        </div>

        <h1>Site Blocked</h1>
        <p className="blocked-site">{site}</p>

        {pomodoroState && (
          <div className="pomodoro-widget">
            <div className="pomodoro-widget-title">Focus Timer</div>
            {pomodoroState.active ? (
              <>
                <div className="widget-timer-time">{timeRemaining}</div>
                <div className="widget-timer-label">{getPomodoroLabel()}</div>
                <div className="widget-timer-sessions">
                  {pomodoroState.sessionsCompleted} completed
                </div>
                <button
                  className="widget-btn widget-btn-stop"
                  onClick={stopPomodoro}
                >
                  <IoStopCircle size={16} />
                  Stop
                </button>
              </>
            ) : (
              <>
                <div className="widget-no-timer">No active session</div>
                <button
                  className="widget-btn widget-btn-start"
                  onClick={startPomodoro}
                >
                  <IoPlayCircle size={16} />
                  Start Focus Session
                </button>
              </>
            )}
          </div>
        )}

        <div className="message-box">
          <IoTimeOutline size={20} />
          <p>{quote}</p>
        </div>

        <button className="snooze-btn" onClick={snoozeSite}>
          Snooze for 10 minutes
        </button>

        <div className="activity-section">
          <ActivityChart dailySessions={stats.dailySessions || {}} weeks={12} />
        </div>

        <div className="info-text">
          <p>
            This site is in your block list. Take a break or focus on something
            more important.
          </p>
        </div>
      </div>
    </div>
  );
}

export default BlockedApp;

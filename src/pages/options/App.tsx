import React, { useState, useEffect } from 'react'
import {
  IoSettingsOutline,
  IoTimerOutline,
  IoLinkOutline,
  IoCloudDownloadOutline,
  IoCloudUploadOutline,
  IoTrashOutline,
  IoWarningOutline,
  IoSparkles,
  IoCloseCircle
} from 'react-icons/io5'
import './styles.css'

function OptionsApp() {
  const [settings, setSettings] = useState({
    pomodoroWorkDuration: 25,
    pomodoroBreakDuration: 5,
    pomodoroLongBreakDuration: 15,
    pomodoroSessionsUntilLongBreak: 4,
    allowDirectLinks: false,
    directLinkExceptions: [] as string[],
    blockingBehavior: 'always' as 'always' | 'focus-only'
  })
  
  const [exceptionInput, setExceptionInput] = useState('')
  const [saveMessage, setSaveMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null)

  useEffect(() => {
    loadSettings()
  }, [])

  const loadSettings = async () => {
    const data = await chrome.storage.sync.get([
      'pomodoroWorkDuration',
      'pomodoroBreakDuration',
      'pomodoroLongBreakDuration',
      'pomodoroSessionsUntilLongBreak',
      'allowDirectLinks',
      'directLinkExceptions',
      'blockingBehavior'
    ])

    setSettings({
      pomodoroWorkDuration: data.pomodoroWorkDuration || 25,
      pomodoroBreakDuration: data.pomodoroBreakDuration || 5,
      pomodoroLongBreakDuration: data.pomodoroLongBreakDuration || 15,
      pomodoroSessionsUntilLongBreak: data.pomodoroSessionsUntilLongBreak || 4,
      allowDirectLinks: data.allowDirectLinks || false,
      directLinkExceptions: data.directLinkExceptions || [],
      blockingBehavior: data.blockingBehavior || 'always'
    })
  }

  const saveSettings = async (updates: Partial<typeof settings>) => {
    const newSettings = { ...settings, ...updates }
    setSettings(newSettings)
    await chrome.storage.sync.set(updates)
    showMessage('Settings saved!', 'success')
  }

  const showMessage = (text: string, type: 'success' | 'error') => {
    setSaveMessage({ text, type })
    setTimeout(() => setSaveMessage(null), 3000)
  }

  const addException = async () => {
    let site = exceptionInput.trim()
    if (!site) return

    site = site.replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/.*$/, '')
    if (!site) return

    if (settings.directLinkExceptions.includes(site)) {
      showMessage('Site already in list', 'error')
      return
    }

    const newExceptions = [...settings.directLinkExceptions, site]
    await saveSettings({ directLinkExceptions: newExceptions })
    setExceptionInput('')
  }

  const removeException = async (site: string) => {
    const newExceptions = settings.directLinkExceptions.filter(s => s !== site)
    await saveSettings({ directLinkExceptions: newExceptions })
  }

  const exportSettings = async () => {
    const data = await chrome.storage.sync.get(null)
    const json = JSON.stringify(data, null, 2)
    const blob = new Blob([json], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    
    const a = document.createElement('a')
    a.href = url
    a.download = `tablock-settings-${new Date().toISOString().split('T')[0]}.json`
    a.click()
    
    URL.revokeObjectURL(url)
    showMessage('Settings exported!', 'success')
  }

  const importSettings = () => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = '.json'
    input.onchange = async (e: any) => {
      const file = e.target.files?.[0]
      if (!file) return

      try {
        const text = await file.text()
        const data = JSON.parse(text)
        
        if (typeof data !== 'object') {
          throw new Error('Invalid settings file')
        }
        
        await chrome.storage.sync.set(data)
        await loadSettings()
        showMessage('Settings imported successfully!', 'success')
      } catch (error) {
        showMessage('Error importing settings', 'error')
        console.error(error)
      }
    }
    input.click()
  }

  const resetStats = async () => {
    if (!confirm('Are you sure you want to reset all statistics? This cannot be undone.')) {
      return
    }
    
    const stats = {
      blockedAttempts: 0,
      timeInFocus: 0,
      pomodoroSessionsCompleted: 0
    }
    
    await chrome.storage.sync.set({ stats })
    showMessage('Statistics reset', 'success')
  }

  const clearAllData = async () => {
    if (!confirm('Are you sure you want to clear ALL data including blocked sites and settings? This cannot be undone.')) {
      return
    }
    
    await chrome.storage.sync.clear()
    await chrome.storage.local.clear()
    
    const DEFAULT_SETTINGS = {
      blockedSites: [],
      focusMode: false,
      pomodoroEnabled: false,
      pomodoroWorkDuration: 25,
      pomodoroBreakDuration: 5,
      pomodoroLongBreakDuration: 15,
      pomodoroSessionsUntilLongBreak: 4,
      allowDirectLinks: false,
      directLinkExceptions: [],
      stats: {
        blockedAttempts: 0,
        timeInFocus: 0,
        pomodoroSessionsCompleted: 0
      }
    }
    
    await chrome.storage.sync.set(DEFAULT_SETTINGS)
    await loadSettings()
    showMessage('All data cleared', 'success')
  }

  return (
    <div className="options-app">
      <div className="options-container">
        <header className="options-header">
          <div className="header-content">
            <IoSettingsOutline size={32} />
            <div>
              <h1>Settings</h1>
              <p className="subtitle">Customize your focus experience</p>
            </div>
          </div>
        </header>

        <div className="options-content">
          {/* Pomodoro Settings */}
          <section className="options-card">
            <div className="card-icon">
              <IoTimerOutline size={24} />
            </div>
            <h2>Pomodoro Timer</h2>
            
            <div className="settings-grid">
              <div className="setting-item">
                <label htmlFor="workDuration">
                  Work Duration
                  <span className="help-text">Minutes per focus session</span>
                </label>
                <input
                  type="number"
                  id="workDuration"
                  min="1"
                  max="60"
                  value={settings.pomodoroWorkDuration}
                  onChange={(e) => saveSettings({ pomodoroWorkDuration: parseInt(e.target.value) })}
                  className="number-input"
                />
              </div>

              <div className="setting-item">
                <label htmlFor="breakDuration">
                  Short Break
                  <span className="help-text">Minutes between sessions</span>
                </label>
                <input
                  type="number"
                  id="breakDuration"
                  min="1"
                  max="30"
                  value={settings.pomodoroBreakDuration}
                  onChange={(e) => saveSettings({ pomodoroBreakDuration: parseInt(e.target.value) })}
                  className="number-input"
                />
              </div>

              <div className="setting-item">
                <label htmlFor="longBreakDuration">
                  Long Break
                  <span className="help-text">Extended break duration</span>
                </label>
                <input
                  type="number"
                  id="longBreakDuration"
                  min="1"
                  max="60"
                  value={settings.pomodoroLongBreakDuration}
                  onChange={(e) => saveSettings({ pomodoroLongBreakDuration: parseInt(e.target.value) })}
                  className="number-input"
                />
              </div>

              <div className="setting-item">
                <label htmlFor="sessionsUntilLongBreak">
                  Sessions Until Long Break
                  <span className="help-text">Cycles before extended break</span>
                </label>
                <input
                  type="number"
                  id="sessionsUntilLongBreak"
                  min="1"
                  max="10"
                  value={settings.pomodoroSessionsUntilLongBreak}
                  onChange={(e) => saveSettings({ pomodoroSessionsUntilLongBreak: parseInt(e.target.value) })}
                  className="number-input"
                />
              </div>
            </div>
          </section>

          {/* Blocking Behavior */}
          <section className="options-card">
            <div className="card-icon">
              <IoWarningOutline size={24} />
            </div>
            <h2>Blocking Behavior</h2>
            
            <div className="toggle-setting">
              <label className="toggle-label">
                <input
                  type="radio"
                  name="blockingBehavior"
                  checked={settings.blockingBehavior === 'always'}
                  onChange={() => saveSettings({ blockingBehavior: 'always' })}
                  className="radio-input"
                />
                <div>
                  <span className="toggle-title">Always block sites</span>
                  <span className="help-text">Sites in your blocklist are always blocked (recommended)</span>
                </div>
              </label>
            </div>

            <div className="toggle-setting">
              <label className="toggle-label">
                <input
                  type="radio"
                  name="blockingBehavior"
                  checked={settings.blockingBehavior === 'focus-only'}
                  onChange={() => saveSettings({ blockingBehavior: 'focus-only' })}
                  className="radio-input"
                />
                <div>
                  <span className="toggle-title">Block only during focus sessions</span>
                  <span className="help-text">Sites are only blocked when a Pomodoro timer is active</span>
                </div>
              </label>
            </div>

            <div className="info-box">
              <strong>Note:</strong> Sites are automatically unblocked during Pomodoro break times. You can also snooze individual sites for 10 minutes from the blocked page.
            </div>
          </section>

          {/* Direct Link Settings */}
          <section className="options-card">
            <div className="card-icon">
              <IoLinkOutline size={24} />
            </div>
            <h2>Direct Link Allowlist</h2>
            
            <div className="toggle-setting">
              <label className="toggle-label">
                <input
                  type="checkbox"
                  checked={settings.allowDirectLinks}
                  onChange={(e) => saveSettings({ allowDirectLinks: e.target.checked })}
                  className="toggle-checkbox"
                />
                <span className="toggle-switch" />
                <div>
                  <span className="toggle-title">Enable direct link allowlist</span>
                  <span className="help-text">Allow specific URLs from search results, block homepage browsing</span>
                </div>
              </label>
            </div>

            {settings.allowDirectLinks && (
              <div className="direct-link-section">
                <div className="input-group">
                  <input
                    type="text"
                    className="text-input"
                    placeholder="e.g., reddit.com"
                    value={exceptionInput}
                    onChange={(e) => setExceptionInput(e.target.value)}
                    onKeyPress={(e) => e.key === 'Enter' && addException()}
                  />
                  <button className="btn btn-primary" onClick={addException}>
                    Add Site
                  </button>
                </div>

                <div className="exceptions-list">
                  {settings.directLinkExceptions.length === 0 ? (
                    <div className="empty-state">
                      <p>No sites configured yet</p>
                    </div>
                  ) : (
                    settings.directLinkExceptions.map(site => (
                      <div key={site} className="exception-item">
                        <span className="site-name">{site}</span>
                        <button
                          className="remove-btn"
                          onClick={() => removeException(site)}
                          title="Remove"
                        >
                          <IoCloseCircle size={18} />
                        </button>
                      </div>
                    ))
                  )}
                </div>

                <div className="info-box">
                  <strong>How it works:</strong> Sites in this list can be accessed through direct links (like clicking a search result), but navigating to their homepage will be blocked.
                </div>
              </div>
            )}
          </section>

          {/* Advanced Settings */}
          <section className="options-card">
            <div className="card-icon">
              <IoSettingsOutline size={24} />
            </div>
            <h2>Advanced</h2>
            
            <div className="button-grid">
              <button className="btn btn-secondary btn-icon" onClick={exportSettings}>
                <IoCloudDownloadOutline size={18} />
                Export Settings
              </button>
              <button className="btn btn-secondary btn-icon" onClick={importSettings}>
                <IoCloudUploadOutline size={18} />
                Import Settings
              </button>
            </div>

            <div className="danger-zone">
              <button className="btn btn-danger btn-icon" onClick={resetStats}>
                <IoTrashOutline size={18} />
                Reset Statistics
              </button>
              <p className="help-text">Clear all blocking and Pomodoro statistics</p>
            </div>

            <div className="danger-zone">
              <button className="btn btn-danger btn-icon" onClick={clearAllData}>
                <IoWarningOutline size={18} />
                Clear All Data
              </button>
              <p className="help-text">Remove all blocked sites and reset all settings</p>
            </div>
          </section>

          {/* Premium Teaser */}
          <section className="options-card premium-card">
            <div className="premium-badge">
              <IoSparkles size={16} />
              Coming Soon
            </div>
            <h2>Premium Features</h2>
            <ul className="feature-list">
              <li>Schedule focus sessions for specific times</li>
              <li>Whitelist mode - block everything except allowed sites</li>
              <li>Advanced statistics and productivity insights</li>
              <li>Custom block page messages</li>
              <li>Password protection for blocks</li>
              <li>Cross-device sync</li>
            </ul>
          </section>
        </div>

        {saveMessage && (
          <div className={`save-toast ${saveMessage.type}`}>
            {saveMessage.text}
          </div>
        )}
      </div>
    </div>
  )
}

export default OptionsApp

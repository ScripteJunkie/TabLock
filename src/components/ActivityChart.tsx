import React, { useState, useEffect } from 'react'

interface ActivityChartProps {
  dailySessions: { [date: string]: number }
  weeks?: number
}

function ActivityChart({ dailySessions, weeks = 12 }: ActivityChartProps) {
  const [workDuration, setWorkDuration] = useState(25) // minutes per session

  // Load work duration setting
  useEffect(() => {
    chrome.storage.sync.get(['pomodoroWorkDuration'], (result) => {
      setWorkDuration(result.pomodoroWorkDuration || 25)
    })
  }, [])

  // Generate last N weeks of dates (up to today)
  const generateDates = () => {
    const dates: Date[] = []
    const today = new Date()
    today.setHours(0, 0, 0, 0) // Reset to start of day
    
    const daysToShow = weeks * 7
    
    for (let i = daysToShow - 1; i >= 0; i--) {
      const date = new Date(today)
      date.setDate(date.getDate() - i)
      dates.push(date)
    }
    
    return dates
  }

  const dates = generateDates()
  
  // Filter to only include dates up to today
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const filteredDates = dates.filter(date => date <= today)
  
  // Get color based on session count
  const getColor = (count: number) => {
    if (count === 0) return '#f0f0f0'
    if (count === 1) return '#c6e7ff'
    if (count === 2) return '#8fc9ff'
    if (count === 3) return '#4da8ff'
    if (count >= 4) return '#0d6efd'
    return '#f0f0f0'
  }

  const formatDate = (date: Date) => {
    return date.toISOString().split('T')[0]
  }

  const formatDateReadable = (date: Date) => {
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
    return `${days[date.getDay()]}, ${months[date.getMonth()]} ${date.getDate()}`
  }

  const formatDuration = (minutes: number) => {
    if (minutes < 60) return `${minutes}m`
    const hours = Math.floor(minutes / 60)
    const mins = minutes % 60
    return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`
  }

  const getDayLabel = (date: Date) => {
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
    return days[date.getDay()]
  }

  const getMonthLabel = (date: Date) => {
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
    return months[date.getMonth()]
  }

  // Group dates by week
  const weekGroups: Date[][] = []
  let currentWeek: Date[] = []
  
  filteredDates.forEach((date, i) => {
    currentWeek.push(date)
    if (currentWeek.length === 7 || i === filteredDates.length - 1) {
      weekGroups.push([...currentWeek])
      currentWeek = []
    }
  })

  // Get month labels for display
  const monthLabels: { month: string, weekIndex: number }[] = []
  let lastMonth = -1
  
  weekGroups.forEach((week, weekIndex) => {
    const month = week[0].getMonth()
    if (month !== lastMonth) {
      monthLabels.push({ month: getMonthLabel(week[0]), weekIndex })
      lastMonth = month
    }
  })

  return (
    <div className="activity-chart">
      <div className="activity-header">
        <span className="activity-title">Focus Activity</span>
        <div className="activity-legend">
          <span className="legend-label">Less</span>
          <div className="legend-box" style={{ background: '#f0f0f0' }} />
          <div className="legend-box" style={{ background: '#c6e7ff' }} />
          <div className="legend-box" style={{ background: '#8fc9ff' }} />
          <div className="legend-box" style={{ background: '#4da8ff' }} />
          <div className="legend-box" style={{ background: '#0d6efd' }} />
          <span className="legend-label">More</span>
        </div>
      </div>

      <div className="chart-container">
        <div className="chart-months">
          {monthLabels.map((label, i) => (
            <span 
              key={i}
              className="month-label"
              style={{ left: `${label.weekIndex * 14}px` }}
            >
              {label.month}
            </span>
          ))}
        </div>

        <div className="chart-grid">
          <div className="chart-days">
            {['Mon', 'Wed', 'Fri'].map(day => (
              <span key={day} className="day-label">{day}</span>
            ))}
          </div>

          <div className="chart-weeks">
            {weekGroups.map((week, weekIndex) => (
              <div key={weekIndex} className="chart-week">
                {week.map((date, dayIndex) => {
                  const dateStr = formatDate(date)
                  const count = dailySessions[dateStr] || 0
                  const isToday = formatDate(new Date()) === dateStr
                  const totalMinutes = count * workDuration
                  
                  const tooltipText = count === 0
                    ? `${formatDateReadable(date)}\nNo sessions`
                    : `${formatDateReadable(date)}\n${count} session${count !== 1 ? 's' : ''} (${formatDuration(totalMinutes)})`
                  
                  return (
                    <div
                      key={dayIndex}
                      className={`chart-day ${isToday ? 'today' : ''}`}
                      style={{ background: getColor(count) }}
                      title={tooltipText}
                    />
                  )
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

export default ActivityChart

import { useEffect, useState } from 'react'
import './App.css'

type TimeEntry = {
  id: string
  task: string
  category?: string
  duration: number
  createdAt: string
}

type ActiveTimer = {
  task: string
  category?: string
  elapsedSeconds: number
  startedAt: number | null
}

type OverviewView = 'today' | 'week' | 'month'

const categories = ['Work', 'Study', 'Personal', 'Health']

function App() {
  const [task, setTask] = useState('')
  const [category, setCategory] = useState('Work')
  const [now, setNow] = useState(Date.now())
  const [editingEntry, setEditingEntry] = useState<TimeEntry | null>(null)
  const [weekOffset, setWeekOffset] = useState(0)
  const [monthOffset, setMonthOffset] = useState(0)
  const [selectedDate, setSelectedDate] = useState<Date | null>(new Date())
  const [overviewView, setOverviewView] = useState<OverviewView>('today')

  const [entries, setEntries] = useState<TimeEntry[]>(() => {
    const savedEntries = localStorage.getItem('time-entries')
    return savedEntries ? JSON.parse(savedEntries) : []
  })

  const [activeTimer, setActiveTimer] = useState<ActiveTimer | null>(() => {
    const savedTimer = localStorage.getItem('active-timer')
    return savedTimer ? JSON.parse(savedTimer) : null
  })

  const isRunning =
    activeTimer !== null && activeTimer.startedAt !== null

  useEffect(() => {
    if (!isRunning) return

    const interval = window.setInterval(() => {
      setNow(Date.now())
    }, 1000)

    return () => window.clearInterval(interval)
  }, [isRunning])

  useEffect(() => {
    localStorage.setItem('time-entries', JSON.stringify(entries))
  }, [entries])

  useEffect(() => {
    if (activeTimer) {
      localStorage.setItem('active-timer', JSON.stringify(activeTimer))
    } else {
      localStorage.removeItem('active-timer')
    }
  }, [activeTimer])

  const getElapsedSeconds = (timer: ActiveTimer, currentTime = Date.now()) => {
    if (timer.startedAt === null) return timer.elapsedSeconds

    return timer.elapsedSeconds +
      Math.floor((currentTime - timer.startedAt) / 1000)
  }

  const elapsedSeconds = activeTimer
    ? getElapsedSeconds(activeTimer, now)
    : 0

  const formatTime = (totalSeconds: number) => {
    const hours = Math.floor(totalSeconds / 3600)
    const minutes = Math.floor((totalSeconds % 3600) / 60)
    const seconds = totalSeconds % 60

    return [hours, minutes, seconds]
      .map((value) => String(value).padStart(2, '0'))
      .join(':')
  }

  const startOrPauseTimer = () => {
    if (!activeTimer) {
      setActiveTimer({
        task,
        category,
        elapsedSeconds: 0,
        startedAt: Date.now(),
      })
      return
    }

    if (activeTimer.startedAt !== null) {
      setActiveTimer({
        ...activeTimer,
        elapsedSeconds: getElapsedSeconds(activeTimer),
        startedAt: null,
      })
      return
    }

    setActiveTimer({ ...activeTimer, startedAt: Date.now() })
  }

  const stopTimer = () => {
    if (!activeTimer) return

    const duration = getElapsedSeconds(activeTimer)

    if (duration > 0) {
      setEntries((currentEntries) => [
        {
          id: String(Date.now()),
          task: activeTimer.task,
          category: activeTimer.category ?? 'Other',
          duration,
          createdAt: new Date().toISOString(),
        },
        ...currentEntries,
      ])
    }

    setActiveTimer(null)
    setTask('')
  }

  const deleteEntry = (id: string) => {
    setEntries((currentEntries) =>
      currentEntries.filter((entry) => entry.id !== id),
    )

    if (editingEntry?.id === id) {
      setEditingEntry(null)
    }
  }

  const saveEntryChanges = () => {
    if (!editingEntry || !editingEntry.task.trim() || editingEntry.duration < 60) {
      return
    }

    setEntries((currentEntries) =>
      currentEntries.map((entry) =>
        entry.id === editingEntry.id
          ? { ...editingEntry, task: editingEntry.task.trim() }
          : entry,
      ),
    )
    setEditingEntry(null)
  }

  const addDays = (date: Date, days: number) => {
    const result = new Date(date)
    result.setDate(result.getDate() + days)
    return result
  }

  const getWeekStart = (date: Date) => {
    const result = new Date(date)
    const day = result.getDay()
    result.setDate(result.getDate() - (day === 0 ? 6 : day - 1))
    result.setHours(0, 0, 0, 0)
    return result
  }

  const today = new Date().toDateString()

  const todayEntries = entries.filter(
    (entry) => new Date(entry.createdAt).toDateString() === today,
  )

  const selectedDateEntries = selectedDate
    ? entries.filter(
        (entry) =>
          new Date(entry.createdAt).toDateString() === selectedDate.toDateString(),
      )
    : []

  const selectedDateCategoryTotals = selectedDateEntries.reduce<Record<string, number>>(
    (totals, entry) => {
      const entryCategory = entry.category ?? 'Other'
      totals[entryCategory] = (totals[entryCategory] ?? 0) + entry.duration
      return totals
    },
    {},
  )

  const todayTotal =
    todayEntries.reduce((total, entry) => total + entry.duration, 0) +
    elapsedSeconds

  const selectedWeekStart = addDays(getWeekStart(new Date()), weekOffset * 7)
  const selectedWeekEnd = addDays(selectedWeekStart, 7)
  const weekDays = Array.from({ length: 7 }, (_, index) =>
    addDays(selectedWeekStart, index),
  )

  const weeklyEntries = entries.filter((entry) => {
    const entryDate = new Date(entry.createdAt)
    return entryDate >= selectedWeekStart && entryDate < selectedWeekEnd
  })

  const dailyTotals = weekDays.map((date) => {
    const completedSeconds = weeklyEntries
      .filter((entry) => new Date(entry.createdAt).toDateString() === date.toDateString())
      .reduce((total, entry) => total + entry.duration, 0)

    const includesActiveTimer =
      activeTimer !== null &&
      date.toDateString() === new Date(now).toDateString() &&
      new Date(now) >= selectedWeekStart &&
      new Date(now) < selectedWeekEnd

    return {
      date,
      duration: completedSeconds + (includesActiveTimer ? elapsedSeconds : 0),
    }
  })

  const weekTotal = dailyTotals.reduce((total, day) => total + day.duration, 0)
  const highestDailyTotal = Math.max(...dailyTotals.map((day) => day.duration), 1)
  const weekLabel = `${selectedWeekStart.toLocaleDateString([], {
    month: 'short',
    day: 'numeric',
  })} – ${addDays(selectedWeekStart, 6).toLocaleDateString([], {
    month: 'short',
    day: 'numeric',
  })}`

  const currentMonth = new Date()
  const selectedMonthStart = new Date(
    currentMonth.getFullYear(),
    currentMonth.getMonth() + monthOffset,
    1,
  )
  const selectedMonthEnd = new Date(
    selectedMonthStart.getFullYear(),
    selectedMonthStart.getMonth() + 1,
    1,
  )
  const daysInMonth = new Date(
    selectedMonthStart.getFullYear(),
    selectedMonthStart.getMonth() + 1,
    0,
  ).getDate()
  const monthDays = Array.from({ length: daysInMonth }, (_, index) =>
    new Date(selectedMonthStart.getFullYear(), selectedMonthStart.getMonth(), index + 1),
  )
  const monthlyEntries = entries.filter((entry) => {
    const entryDate = new Date(entry.createdAt)
    return entryDate >= selectedMonthStart && entryDate < selectedMonthEnd
  })
  const monthlyTotalsByDay = monthlyEntries.reduce<Record<string, number>>(
    (totals, entry) => {
      const dateKey = new Date(entry.createdAt).toDateString()
      totals[dateKey] = (totals[dateKey] ?? 0) + entry.duration
      return totals
    },
    {},
  )
  const isCurrentMonth =
    selectedMonthStart.getFullYear() === currentMonth.getFullYear() &&
    selectedMonthStart.getMonth() === currentMonth.getMonth()

  if (activeTimer && isCurrentMonth) {
    const dateKey = new Date(now).toDateString()
    monthlyTotalsByDay[dateKey] =
      (monthlyTotalsByDay[dateKey] ?? 0) + elapsedSeconds
  }

  const monthlyCategoryTotals = monthlyEntries.reduce<Record<string, number>>(
    (totals, entry) => {
      const entryCategory = entry.category ?? 'Other'
      totals[entryCategory] = (totals[entryCategory] ?? 0) + entry.duration
      return totals
    },
    {},
  )

  if (activeTimer && isCurrentMonth) {
    const activeCategory = activeTimer.category ?? 'Other'
    monthlyCategoryTotals[activeCategory] =
      (monthlyCategoryTotals[activeCategory] ?? 0) + elapsedSeconds
  }

  const monthTotal = Object.values(monthlyTotalsByDay).reduce(
    (total, duration) => total + duration,
    0,
  )
  const activeDays = monthDays.filter(
    (day) => (monthlyTotalsByDay[day.toDateString()] ?? 0) > 0,
  ).length
  const leadingEmptyDays = (selectedMonthStart.getDay() + 6) % 7

  const toggleOverview = (view: Exclude<OverviewView, 'today'>) => {
    if (overviewView === view) {
      setOverviewView('today')
      setSelectedDate(new Date())
      return
    }

    setOverviewView(view)
    setSelectedDate(new Date())
  }

  return (
    <main className="app">
      <header className="app-header">
        <div className="brand">
          <span className="brand-mark">T</span>
          <div>
            <p>TIME / RECORD</p>
            <span>Make the hours visible.</span>
          </div>
        </div>
        <p className="date-stamp">
          {new Date().toLocaleDateString([], {
            weekday: 'long',
            month: 'short',
            day: 'numeric',
          })}
        </p>
      </header>

      <section className="timer-card">
        <p className="eyebrow">TIME TRACKER</p>
        <h1>Track your focus.</h1>
        <p className="subtitle">Start a task and make every minute count.</p>

        <label htmlFor="task">What are you working on?</label>
        <input
          id="task"
          value={activeTimer ? activeTimer.task : task}
          onChange={(event) => setTask(event.target.value)}
          placeholder="For example, building my portfolio"
          disabled={activeTimer !== null}
        />

        <label htmlFor="category">Category</label>
        <select
          id="category"
          value={activeTimer ? activeTimer.category ?? 'Other' : category}
          onChange={(event) => setCategory(event.target.value)}
          disabled={activeTimer !== null}
        >
          {categories.map((item) => (
            <option key={item}>{item}</option>
          ))}
        </select>

        <p className="timer">{formatTime(elapsedSeconds)}</p>

        <div className="actions">
          <button
            className="start-button"
            type="button"
            onClick={startOrPauseTimer}
            disabled={!task && !activeTimer}
          >
            {isRunning ? 'Pause timer' : 'Start timer'}
          </button>

          <button
            className="stop-button"
            type="button"
            onClick={stopTimer}
            disabled={!activeTimer}
          >
            Stop & save
          </button>
        </div>
      </section>

      <section className="summary-card">
        <p>Today’s tracked time</p>
        <strong>{formatTime(todayTotal)}</strong>
        <span>
          {activeTimer
            ? `Currently tracking: ${activeTimer.task}`
            : 'No active timer'}
        </span>
      </section>

      <nav className="overview-switcher" aria-label="Overview views">
        <button
          className={overviewView === 'week' ? 'active' : ''}
          type="button"
          onClick={() => toggleOverview('week')}
          aria-pressed={overviewView === 'week'}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <rect x="3" y="4" width="18" height="17" rx="2" />
            <path d="M3 9h18M8 2v4M16 2v4M7 13h3M14 13h3M7 17h3" />
          </svg>
          Week overview
        </button>
        <button
          className={overviewView === 'month' ? 'active' : ''}
          type="button"
          onClick={() => toggleOverview('month')}
          aria-pressed={overviewView === 'month'}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <rect x="3" y="4" width="18" height="17" rx="2" />
            <path d="M3 9h18M8 2v4M16 2v4M7 13h2M11 13h2M15 13h2M7 17h2M11 17h2M15 17h2" />
          </svg>
          Monthly overview
        </button>
      </nav>

      <section className={`entries-card weekly-card${overviewView !== 'week' ? ' overview-hidden' : ''}`}>
        <div className="week-header">
          <div>
            <p className="eyebrow">WEEKLY OVERVIEW</p>
            <h2>{weekLabel}</h2>
          </div>
          <div className="week-navigation">
            <button type="button" onClick={() => setWeekOffset((value) => value - 1)}>
              Previous
            </button>
            <button
              type="button"
              onClick={() => setWeekOffset((value) => value + 1)}
              disabled={weekOffset === 0}
            >
              Next
            </button>
          </div>
        </div>

        <p className="week-total">Total this week: <strong>{formatTime(weekTotal)}</strong></p>

        <div className="weekly-chart" aria-label="Daily tracked time for the selected week">
          {dailyTotals.map((day) => (
            <button
              className={`chart-day${
                selectedDate?.toDateString() === day.date.toDateString() ? ' is-selected' : ''
              }`}
              key={day.date.toISOString()}
              type="button"
              onClick={() => setSelectedDate(day.date)}
              aria-pressed={selectedDate?.toDateString() === day.date.toDateString()}
            >
              <span className="chart-time">{formatTime(day.duration)}</span>
              <div className="chart-track">
                <div
                  className="chart-bar"
                  style={{ height: `${(day.duration / highestDailyTotal) * 100}%` }}
                  title={`${formatTime(day.duration)} tracked`}
                />
              </div>
              <span>{day.date.toLocaleDateString([], { weekday: 'short' })}</span>
            </button>
          ))}
        </div>
      </section>

      <section className={`entries-card monthly-card${overviewView !== 'month' ? ' overview-hidden' : ''}`}>
        <div className="week-header">
          <div>
            <p className="eyebrow">MONTHLY OVERVIEW</p>
            <h2>
              {selectedMonthStart.toLocaleDateString([], {
                month: 'long',
                year: 'numeric',
              })}
            </h2>
          </div>
          <div className="week-navigation">
            <button
              type="button"
              onClick={() => {
                setMonthOffset((value) => value - 1)
                setSelectedDate(null)
              }}
            >
              Previous
            </button>
            <button
              type="button"
              onClick={() => {
                setMonthOffset((value) => value + 1)
                setSelectedDate(null)
              }}
              disabled={monthOffset === 0}
            >
              Next
            </button>
          </div>
        </div>

        <div className="month-stats">
          <div>
            <span>Total tracked</span>
            <strong>{formatTime(monthTotal)}</strong>
          </div>
          <div>
            <span>Active days</span>
            <strong>{activeDays}</strong>
          </div>
          <div>
            <span>Sessions</span>
            <strong>{monthlyEntries.length}</strong>
          </div>
        </div>

        <div className="month-calendar">
          {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => (
            <span className="calendar-heading" key={day}>{day}</span>
          ))}
          {Array.from({ length: leadingEmptyDays }).map((_, index) => (
            <div className="calendar-empty" key={`empty-${index}`} />
          ))}
          {monthDays.map((day) => {
            const duration = monthlyTotalsByDay[day.toDateString()] ?? 0
            return (
              <button
                type="button"
                className={`calendar-day${duration > 0 ? ' has-time' : ''}${
                  selectedDate?.toDateString() === day.toDateString() ? ' is-selected' : ''
                }`}
                key={day.toISOString()}
                onClick={() => setSelectedDate(day)}
                aria-pressed={selectedDate?.toDateString() === day.toDateString()}
              >
                <span>{day.getDate()}</span>
                {duration > 0 && <strong>{formatTime(duration)}</strong>}
              </button>
            )
          })}
        </div>

        <h3 className="monthly-breakdown-title">Category totals</h3>
        {Object.keys(monthlyCategoryTotals).length === 0 ? (
          <p className="empty-message">No tracked time this month.</p>
        ) : (
          <ul className="entry-list">
            {Object.entries(monthlyCategoryTotals).map(([name, duration]) => (
              <li className="entry" key={name}>
                <strong>{name}</strong>
                <b>{formatTime(duration)}</b>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="entries-card">
        <h2>
          {selectedDate
            ? `${selectedDate.toLocaleDateString([], {
                month: 'long',
                day: 'numeric',
              })} category breakdown`
            : 'Select a day to view its category breakdown'}
        </h2>
        {Object.keys(selectedDateCategoryTotals).length === 0 ? (
          <p className="empty-message">No completed sessions for this day.</p>
        ) : (
          <ul className="entry-list">
            {Object.entries(selectedDateCategoryTotals).map(([name, duration]) => (
              <li key={name} className="entry">
                <strong>{name}</strong>
                <b>{formatTime(duration)}</b>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="entries-card">
        <h2>
          {selectedDate
            ? `Entries for ${selectedDate.toLocaleDateString([], {
                month: 'long',
                day: 'numeric',
              })}`
            : 'Select a day to view its entries'}
        </h2>

        {selectedDateEntries.length === 0 ? (
          <p className="empty-message">No completed sessions for this day.</p>
        ) : (
          <ul className="entry-list">
            {selectedDateEntries.map((entry) => (
              <li key={entry.id} className="entry">
                {editingEntry?.id === entry.id ? (
                  <div className="edit-entry">
                    <input
                      aria-label="Task name"
                      value={editingEntry.task}
                      onChange={(event) =>
                        setEditingEntry({ ...editingEntry, task: event.target.value })
                      }
                    />
                    <select
                      aria-label="Category"
                      value={editingEntry.category ?? 'Other'}
                      onChange={(event) =>
                        setEditingEntry({ ...editingEntry, category: event.target.value })
                      }
                    >
                      {categories.map((item) => (
                        <option key={item}>{item}</option>
                      ))}
                      <option>Other</option>
                    </select>
                    <input
                      aria-label="Duration in minutes"
                      type="number"
                      min="1"
                      step="1"
                      value={Math.round(editingEntry.duration / 60)}
                      onChange={(event) =>
                        setEditingEntry({
                          ...editingEntry,
                          duration: Number(event.target.value) * 60,
                        })
                      }
                    />
                    <span className="minutes-label">minutes</span>
                    <div className="edit-actions">
                      <button className="save-button" type="button" onClick={saveEntryChanges}>
                        Save
                      </button>
                      <button type="button" onClick={() => setEditingEntry(null)}>
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div>
                      <strong>{entry.task}</strong>
                      <span>{entry.category ?? 'Other'}</span>
                    </div>

                    <div className="entry-actions">
                      <b>{formatTime(entry.duration)}</b>
                      <button type="button" onClick={() => setEditingEntry(entry)}>
                        Edit
                      </button>
                      <button type="button" onClick={() => deleteEntry(entry.id)}>
                        Delete
                      </button>
                    </div>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  )
}

export default App

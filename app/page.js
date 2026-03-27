'use client';

import { useState, useEffect, useCallback } from 'react';
import styles from './page.module.css';
import branchesData from './data/branches.json';

// Reformat date to YYYY-MM-DD
function getTodayDate() {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

const CONCURRENCY_LIMIT = 5;

export default function Home() {
  const [date, setDate] = useState(getTodayDate());
  const [reservations, setReservations] = useState({});
  const [loading, setLoading] = useState(false);
  const [loadingProgress, setLoadingProgress] = useState(0);
  const [selectedBranches, setSelectedBranches] = useState(new Set(branchesData.map(b => b.num)));

  const toggleBranch = (branchNum) => {
    const next = new Set(selectedBranches);
    if (next.has(branchNum)) {
      next.delete(branchNum);
    } else {
      next.add(branchNum);
    }
    setSelectedBranches(next);
  };

  const toggleAllBranches = () => {
    if (selectedBranches.size === branchesData.length) {
      setSelectedBranches(new Set());
    } else {
      setSelectedBranches(new Set(branchesData.map(b => b.num)));
    }
  };

  const fetchReservations = useCallback(async (selectedDate) => {
    setLoading(true);
    setReservations({});
    
    // Flatten tasks into [branch, theme] pairs
    const tasks = [];
    branchesData.forEach(branch => {
      if (branch.themes && branch.themes.length > 0) {
        branch.themes.forEach(theme => {
          tasks.push({ branch, theme });
        });
      }
    });

    setLoadingProgress(0);
    const totalTasks = tasks.length;
    let completed = 0;

    // Helper to fetch one theme
    const fetchTheme = async ({ branch, theme }) => {
      try {
        const res = await fetch(`/api/escape?date=${selectedDate}&zizumNum=${branch.num}&themeNum=${theme.theme_num}`);
        const data = await res.json();
        
        // Accumulate progressively
        setReservations(prev => ({
          ...prev,
          [`${branch.num}_${theme.info_num}`]: data.data || []
        }));
      } catch (err) {
        console.error('Failed to fetch:', err);
      } finally {
        completed++;
        setLoadingProgress(Math.floor((completed / totalTasks) * 100));
      }
    };

    // Concurrency queue
    const queue = [];
    for (const task of tasks) {
      const p = fetchTheme(task).then(() => {
        queue.splice(queue.indexOf(p), 1);
      });
      queue.push(p);
      if (queue.length >= CONCURRENCY_LIMIT) {
        await Promise.race(queue);
      }
    }
    
    await Promise.all(queue);
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchReservations(date);
  }, [date, fetchReservations]);

  const handleDateChange = (e) => {
    if (e.target.value) {
      setDate(e.target.value);
    }
  };

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <h1 className={styles.title}>Key Escape Master</h1>
        <p className={styles.subtitle}>통합 방탈출 예약 현황 대시보드</p>
      </header>

      <section className={styles.controls}>
        <div className={styles.dateSelector}>
          <input 
            type="date" 
            className={styles.datePicker} 
            value={date} 
            onChange={handleDateChange} 
            min={getTodayDate()}
          />
        </div>
        
        <div className={styles.filterSection}>
          <div className={styles.filterHeader}>
            <span className={styles.filterTitle}>지점 필터</span>
            <button className={styles.filterToggleAll} onClick={toggleAllBranches}>
              {selectedBranches.size === branchesData.length ? '전체 해제' : '전체 선택'}
            </button>
          </div>
          <div className={styles.branchCheckboxes}>
            {branchesData.map(branch => (
              <label key={branch.num} className={styles.checkboxLabel}>
                <input 
                  type="checkbox" 
                  checked={selectedBranches.has(branch.num)}
                  onChange={() => toggleBranch(branch.num)}
                />
                <span className={styles.checkboxText}>{branch.name}</span>
              </label>
            ))}
          </div>
        </div>
      </section>

      {loading && Object.keys(reservations).length === 0 ? (
        <div className={styles.loadingState}>
          <div className={styles.spinner}></div>
          <div className={styles.loadingText}>Fetching all branch data... {loadingProgress}%</div>
        </div>
      ) : (
        <main className={styles.dashboard}>
          {/* Available Themes Section */}
          {(() => {
            const available = [];
            branchesData.forEach(branch => {
              if (!selectedBranches.has(branch.num)) return;
              branch.themes.forEach(theme => {
                const times = reservations[`${branch.num}_${theme.info_num}`];
                if (times && times.some(t => t.enable === 'Y')) {
                  available.push({ branch, theme, times });
                }
              });
            });

            if (available.length === 0) return null;

            return (
              <section className={styles.branchSection}>
                <h2 className={`${styles.branchTitle} ${styles.availableHeader}`}>🔥 예약 가능 테마</h2>
                <div className={styles.themesGrid}>
                  {available.map(({ branch, theme, times }) => (
                    <ThemeCard 
                      key={`${branch.num}_${theme.info_num}`} 
                      branch={branch} 
                      theme={theme} 
                      times={times} 
                    />
                  ))}
                </div>
                <div className={styles.sectionDivider}></div>
              </section>
            );
          })()}

          {/* Regular Branch Sections */}
          {branchesData
            .filter(branch => selectedBranches.has(branch.num))
            .map(branch => {
              if (!branch.themes || branch.themes.length === 0) return null;

              return (
                <section key={branch.num} className={styles.branchSection}>
                  <h2 className={styles.branchTitle}>{branch.name}</h2>
                  <div className={styles.themesGrid}>
                    {branch.themes.map(theme => {
                      const times = reservations[`${branch.num}_${theme.info_num}`];
                      return (
                        <ThemeCard 
                          key={theme.info_num} 
                          branch={branch} 
                          theme={theme} 
                          times={times} 
                        />
                      );
                    })}
                  </div>
                </section>
              );
            })}
        </main>
      )}
    </div>
  );
}

function ThemeCard({ branch, theme, times }) {
  if (!times) {
    return (
      <div className={styles.skeletonCard}>
        <div className={styles.skeletonTitle}></div>
        <div className={styles.skeletonSubtitle}></div>
        <div className={styles.skeletonTimes}>
          <div className={styles.skeletonTime}></div>
          <div className={styles.skeletonTime}></div>
          <div className={styles.skeletonTime}></div>
        </div>
      </div>
    );
  }

  return (
    <article className={styles.themeCard}>
      <div className={styles.themeHeader}>
        <div>
          <h3 className={styles.themeName}>{theme.info_name}</h3>
          <span className={styles.branchBadge}>{branch.name}</span>
          {branch.category === 'movie' && <span className={styles.themeGenre}>Movie Mood</span>}
        </div>
      </div>
      <ul className={styles.timeList}>
        {times.length > 0 ? (
          times.map((t, idx) => {
            const timeStr = `${t.hh}:${t.mm}`;
            const isAvailable = t.enable === 'Y';
            return (
              <li 
                key={idx} 
                className={`${styles.timeSlot} ${isAvailable ? styles.available : styles.booked}`}
                onClick={() => {
                  if (isAvailable) {
                    window.open(`https://www.keyescape.com/reservation1.php?zizum_num=${branch.num}&theme_num=${theme.theme_num}&theme_info_num=${theme.info_num}`, '_blank');
                  }
                }}
                title={isAvailable ? '예약 가능 (새 탭으로 이동)' : '예약 마감'}
              >
                {timeStr}
              </li>
            );
          })
        ) : (
          <li className={styles.timeSlot + ' ' + styles.booked} style={{width: '100%', textAlign: 'center'}}>
            운영 시간 또는 데이터 없음
          </li>
        )}
      </ul>
    </article>
  );
}

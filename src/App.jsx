import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  Flame, Trophy, Dumbbell, Sparkles, Timer as TimerIcon, ListChecks,
  Plus, X, Check, RotateCcw, Play, Pause, Gift, Shield,
} from "lucide-react";

const STORAGE_KEY = "gym-rl-state-v1";

const TIER_META = {
  small:  { label: "Small",   weight: 6, points: 5,  color: "var(--teal)" },
  medium: { label: "Medium",  weight: 3, points: 10, color: "var(--amber)" },
  large:  { label: "Jackpot", weight: 1, points: 25, color: "var(--gold)" },
};

const DEFAULT_REWARDS = [
  { id: "r1", label: "2 min guilt-free phone scroll", tier: "small" },
  { id: "r2", label: "Watch one bushcraft or AoE2 clip", tier: "small" },
  { id: "r3", label: "Hype song + victory dance", tier: "small" },
  { id: "r4", label: "Send a friend a voice note bragging about it", tier: "small" },
  { id: "r5", label: "Pick tonight's YouTube video", tier: "small" },
  { id: "r6", label: "5 minutes, feet up, no phone", tier: "small" },
  { id: "r19", label: "20 minutes digging for new tracks", tier: "small" },
  { id: "r20", label: "Quick freestyle mix, just for you", tier: "small" },
  { id: "r7", label: "30 min of an AoE2 ranked match or pro replay", tier: "medium" },
  { id: "r8", label: "A full bushcraft episode, no guilt", tier: "medium" },
  { id: "r9", label: "Skip one chore guilt-free", tier: "medium" },
  { id: "r10", label: "Long, unhurried shower", tier: "medium" },
  { id: "r11", label: "Try that new recipe you've been curious about", tier: "medium" },
  { id: "r12", label: "Proper moka pot espresso, no rushing it", tier: "medium" },
  { id: "r21", label: "An hour at the pottery wheel", tier: "medium" },
  { id: "r22", label: "New clay, glaze, or a mixing tool", tier: "medium" },
  { id: "r26", label: "Drill one new DJ transition, zero pressure", tier: "medium" },
  { id: "r27", label: "One custom AoE2 game, try that build order", tier: "medium" },
  { id: "r13", label: "New volleyball gear (knee pads, shoes, ball)", tier: "large" },
  { id: "r14", label: "Splurge on that kitchen gadget you've wanted", tier: "large" },
  { id: "r15", label: "New AoE2 DLC or a game on your wishlist", tier: "large" },
  { id: "r16", label: "Plan a bushcraft or outdoor day trip", tier: "large" },
  { id: "r17", label: "New trainers or a workout kit upgrade", tier: "large" },
  { id: "r18", label: "A proper night out — cinema, event, something fun", tier: "large" },
  { id: "r23", label: "Ticket to a rave or club night", tier: "large" },
  { id: "r24", label: "New DJ gear or vinyl splurge", tier: "large" },
  { id: "r25", label: "A pottery class or studio session", tier: "large" },
];

const DEFAULT_MISSIONS = [
  "Listen to a brand new song or playlist today",
  "Count your reps out loud instead of in your head",
  "Switch up your usual workout order",
  "People-watch for 30 seconds between sets instead of your phone",
  "Text a friend one line about how it's going, mid-session",
  "Try beating your rest timer by 5 seconds, once",
  "Nod or say hi to one stranger at the gym",
  "Do your warm-up somewhere different than usual",
  "Count your reps in Italian",
  "Between sets, queue your next 3 tracks like you're building a transition",
  "Notice one new texture or sound nearby — read the room like you'd read clay",
  "Ride one rest break like the anticipation before a drop",
  "Mentally sketch your next AoE2 opening between sets",
  "Reset your stance fully between reps, like stepping up to serve",
];

const DEFAULT_STATE = {
  totalPoints: 0,
  totalVisits: 0,
  streak: 0,
  lastVisitDate: null,
  visits: [],
  rewardPool: DEFAULT_REWARDS,
  missionPool: DEFAULT_MISSIONS,
  todayMissions: { date: null, missions: [], completed: [] },
  timerSettings: { work: 40, rest: 20, rounds: 8 },
  streakShield: { available: true, weekStart: null },
};

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return { ...DEFAULT_STATE, ...JSON.parse(raw) };
  } catch (e) {
    // ignore corrupt/missing data, fall back to defaults
  }
  return DEFAULT_STATE;
}
function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) {
    console.error("save failed", e);
  }
}

function todayStr() {
  return new Date().toLocaleDateString("en-CA");
}
function daysBetween(d1, d2) {
  if (!d1) return Infinity;
  const a = new Date(d1 + "T00:00:00");
  const b = new Date(d2 + "T00:00:00");
  return Math.round((b - a) / 86400000);
}
function mondayOf(dateStr) {
  const d = new Date(dateStr + "T00:00:00");
  const day = d.getDay();
  d.setDate(d.getDate() - (day === 0 ? 6 : day - 1));
  return d.toLocaleDateString("en-CA");
}
function pickWeighted(pool) {
  const total = pool.reduce((s, r) => s + TIER_META[r.tier].weight, 0);
  let r = Math.random() * total;
  for (const item of pool) {
    const w = TIER_META[item.tier].weight;
    if (r < w) return item;
    r -= w;
  }
  return pool[pool.length - 1];
}
function stageFor(streak) {
  if (streak >= 66) return { name: "Automatic" };
  if (streak >= 21) return { name: "Locked In" };
  if (streak >= 7) return { name: "Building Momentum" };
  return { name: "Showing Up" };
}
function fmtTime(s) {
  const m = Math.floor(s / 60).toString().padStart(2, "0");
  const sec = Math.floor(s % 60).toString().padStart(2, "0");
  return `${m}:${sec}`;
}
function last14(visits) {
  const dates = new Set(visits.map((v) => v.date));
  const out = [];
  for (let i = 13; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const str = d.toLocaleDateString("en-CA");
    out.push({ date: str, hit: dates.has(str) });
  }
  return out;
}

export default function App() {
  const [state, setState] = useState(loadState);
  const [tab, setTab] = useState("dashboard");
  const [spinning, setSpinning] = useState(false);
  const [spinLabel, setSpinLabel] = useState("");
  const [lastReward, setLastReward] = useState(null);
  const [justEarned, setJustEarned] = useState(null);
  const [shieldUsed, setShieldUsed] = useState(false);
  const spinIntervalRef = useRef(null);
  const spinTimeoutRef = useRef(null);

  const updateState = useCallback((updater) => {
    setState((prev) => {
      const next = typeof updater === "function" ? updater(prev) : updater;
      saveState(next);
      return next;
    });
  }, []);

  useEffect(() => {
    const today = todayStr();
    if (state.todayMissions.date !== today) {
      const pool = state.missionPool.length ? state.missionPool : DEFAULT_MISSIONS;
      const shuffled = [...pool].sort(() => Math.random() - 0.5);
      const picks = shuffled.slice(0, Math.min(2, shuffled.length));
      updateState((prev) => ({
        ...prev,
        todayMissions: { date: today, missions: picks, completed: [] },
      }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    return () => {
      clearInterval(spinIntervalRef.current);
      clearTimeout(spinTimeoutRef.current);
    };
  }, []);

  const alreadyLoggedToday = state.lastVisitDate === todayStr();
  const stage = stageFor(state.streak);

  function toggleMission(m) {
    if (alreadyLoggedToday) return;
    updateState((prev) => {
      const completed = prev.todayMissions.completed.includes(m)
        ? prev.todayMissions.completed.filter((x) => x !== m)
        : [...prev.todayMissions.completed, m];
      return { ...prev, todayMissions: { ...prev.todayMissions, completed } };
    });
  }

  function runSpin(onDone) {
    const pool = state.rewardPool.length ? state.rewardPool : DEFAULT_REWARDS;
    setSpinning(true);
    setLastReward(null);
    let ticks = 0;
    const maxTicks = 16;
    spinIntervalRef.current = setInterval(() => {
      const r = pool[Math.floor(Math.random() * pool.length)];
      setSpinLabel(r.label);
      ticks++;
      if (ticks >= maxTicks) {
        clearInterval(spinIntervalRef.current);
        const finalReward = pickWeighted(pool);
        setSpinLabel(finalReward.label);
        spinTimeoutRef.current = setTimeout(() => {
          setSpinning(false);
          onDone(finalReward);
        }, 550);
      }
    }, 75);
  }

  function logVisit() {
    if (alreadyLoggedToday) return;
    const today = todayStr();
    const completedMissions = state.todayMissions.completed;
    const missionBonus = completedMissions.length * 5;
    const basePoints = 10;

    runSpin((reward) => {
      setLastReward(reward);
      updateState((prev) => {
        const diff = daysBetween(prev.lastVisitDate, today);
        const thisWeek = mondayOf(today);
        const shield = prev.streakShield.weekStart === thisWeek
          ? prev.streakShield
          : { available: true, weekStart: thisWeek };

        let newStreak;
        let usedShield = false;
        if (prev.lastVisitDate && diff === 1) {
          newStreak = prev.streak + 1;
        } else if (prev.lastVisitDate && diff === 2 && shield.available) {
          newStreak = prev.streak + 1;
          usedShield = true;
        } else {
          newStreak = 1;
        }
        setShieldUsed(usedShield);

        const earned = basePoints + missionBonus + TIER_META[reward.tier].points;
        setJustEarned(earned);
        const visit = {
          date: today,
          points: earned,
          reward: { label: reward.label, tier: reward.tier },
          missions: completedMissions,
        };
        return {
          ...prev,
          totalPoints: prev.totalPoints + earned,
          totalVisits: prev.totalVisits + 1,
          streak: newStreak,
          lastVisitDate: today,
          visits: [visit, ...prev.visits].slice(0, 60),
          streakShield: { available: shield.available && !usedShield, weekStart: thisWeek },
        };
      });
    });
  }

  function addMission(text) {
    if (!text.trim()) return;
    updateState((prev) => ({ ...prev, missionPool: [...prev.missionPool, text.trim()] }));
  }
  function removeMission(text) {
    updateState((prev) => ({ ...prev, missionPool: prev.missionPool.filter((m) => m !== text) }));
  }
  function addReward(label, tier) {
    if (!label.trim()) return;
    updateState((prev) => ({
      ...prev,
      rewardPool: [...prev.rewardPool, { id: "r" + Date.now(), label: label.trim(), tier }],
    }));
  }
  function removeReward(id) {
    updateState((prev) => ({ ...prev, rewardPool: prev.rewardPool.filter((r) => r.id !== id) }));
  }
  function saveTimerSettings(settings) {
    updateState((prev) => ({ ...prev, timerSettings: settings }));
  }
  function resetAll() {
    updateState(() => ({ ...DEFAULT_STATE, todayMissions: { date: null, missions: [], completed: [] } }));
    setLastReward(null);
    setJustEarned(null);
    setShieldUsed(false);
  }

  return (
    <div style={styles.wrap}>
      <GlobalStyle />
      <div style={styles.container}>
        <Header streak={state.streak} stage={stage} totalPoints={state.totalPoints} totalVisits={state.totalVisits} shieldAvailable={state.streakShield.available} />
        <TabNav tab={tab} setTab={setTab} />

        {tab === "dashboard" && (
          <Dashboard
            state={state}
            alreadyLoggedToday={alreadyLoggedToday}
            shieldUsed={shieldUsed}
            toggleMission={toggleMission}
            logVisit={logVisit}
            spinning={spinning}
            spinLabel={spinLabel}
            lastReward={lastReward}
            justEarned={justEarned}
          />
        )}
        {tab === "missions" && (
          <MissionsTab missionPool={state.missionPool} addMission={addMission} removeMission={removeMission} />
        )}
        {tab === "rewards" && (
          <RewardsTab rewardPool={state.rewardPool} addReward={addReward} removeReward={removeReward} />
        )}
        {tab === "timer" && <TimerTab settings={state.timerSettings} onSave={saveTimerSettings} />}

        <ResetFooter onReset={resetAll} />
      </div>
    </div>
  );
}

function GlobalStyle() {
  return (
    <style>{`
      :root {
        --court-navy: #12181F;
        --net-black: #0A0D12;
        --card: #1A222C;
        --chalk: #F2EFE9;
        --chalk-dim: #9AA1AB;
        --amber: #E8A33D;
        --amber-dim: #C6842A;
        --teal: #3FA796;
        --coral: #E0563D;
        --gold: #F2C14E;
        --line: #2A3441;
      }
      html, body, #root { height: 100%; }
      body { margin: 0; background: var(--court-navy); }
      .grl-scoreboard { font-family: 'Teko', sans-serif; letter-spacing: 0.02em; }
      .grl-mono { font-family: 'JetBrains Mono', monospace; }
      @keyframes grl-flicker {
        0%, 100% { opacity: 1; }
        50% { opacity: 0.75; }
      }
      @media (prefers-reduced-motion: reduce) {
        .grl-flame { animation: none !important; }
        * { transition: none !important; }
      }
      .grl-flame { animation: grl-flicker 1.6s ease-in-out infinite; }
      .grl-btn { transition: transform 0.12s ease, background 0.15s ease; }
      .grl-btn:active { transform: scale(0.97); }
      .grl-chip { transition: background 0.15s ease, border-color 0.15s ease; }
    `}</style>
  );
}

const styles = {
  wrap: {
    background: "var(--court-navy)",
    minHeight: "100vh",
    padding: "16px 12px 40px",
    fontFamily: "'Inter', sans-serif",
    color: "var(--chalk)",
  },
  container: { maxWidth: 480, margin: "0 auto" },
};

function Header({ streak, stage, totalPoints, totalVisits, shieldAvailable }) {
  return (
    <div style={{ background: "var(--net-black)", border: "1px solid var(--line)", borderRadius: 16, padding: "18px 18px 14px", marginBottom: 14 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <Flame className="grl-flame" size={26} color="var(--amber)" fill="var(--amber)" />
          <span className="grl-scoreboard" style={{ fontSize: 42, lineHeight: 1, color: "var(--chalk)" }}>{streak}</span>
          <span style={{ fontSize: 13, color: "var(--chalk-dim)", marginTop: 6 }}>day streak</span>
          <span title={shieldAvailable ? "Streak shield ready — one missed day this week won't break your streak" : "Streak shield used this week"} style={{ display: "flex", alignItems: "center", marginTop: 6, marginLeft: 2 }}>
            <Shield size={14} color={shieldAvailable ? "var(--teal)" : "var(--line)"} fill={shieldAvailable ? "rgba(63,167,150,0.25)" : "none"} />
          </span>
        </div>
        <div style={{ textAlign: "right" }}>
          <div className="grl-scoreboard" style={{ fontSize: 24, color: "var(--amber)" }}>{totalPoints}</div>
          <div style={{ fontSize: 11, color: "var(--chalk-dim)", marginTop: -4 }}>pts</div>
        </div>
      </div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 6 }}>
        <span style={{ fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.06em", color: "var(--teal)", background: "rgba(63,167,150,0.12)", padding: "3px 8px", borderRadius: 999 }}>
          {stage.name}
        </span>
        <span style={{ fontSize: 11, color: "var(--chalk-dim)" }}>{totalVisits} lifetime visits</span>
      </div>
    </div>
  );
}

const TABS = [
  { id: "dashboard", label: "Today", icon: Dumbbell },
  { id: "missions", label: "Missions", icon: ListChecks },
  { id: "rewards", label: "Rewards", icon: Gift },
  { id: "timer", label: "Timer", icon: TimerIcon },
];

function TabNav({ tab, setTab }) {
  return (
    <div style={{ display: "flex", gap: 6, marginBottom: 14 }}>
      {TABS.map((t) => {
        const Icon = t.icon;
        const active = tab === t.id;
        return (
          <button
            key={t.id}
            className="grl-btn"
            onClick={() => setTab(t.id)}
            style={{
              flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 4,
              padding: "9px 4px", borderRadius: 12,
              border: active ? "1px solid var(--amber)" : "1px solid var(--line)",
              background: active ? "rgba(232,163,61,0.1)" : "var(--card)",
              color: active ? "var(--amber)" : "var(--chalk-dim)", cursor: "pointer",
            }}
          >
            <Icon size={16} />
            <span style={{ fontSize: 10.5, fontWeight: 600 }}>{t.label}</span>
          </button>
        );
      })}
    </div>
  );
}

function Dashboard({ state, alreadyLoggedToday, toggleMission, logVisit, spinning, spinLabel, lastReward, justEarned, shieldUsed }) {
  const days = last14(state.visits);
  const recent = state.visits.slice(0, 5);

  return (
    <div>
      <Card>
        <SectionLabel>Last 14 days</SectionLabel>
        <div style={{ display: "flex", gap: 5, marginTop: 8 }}>
          {days.map((d) => (
            <div key={d.date} title={d.date} style={{ flex: 1, aspectRatio: "1", borderRadius: 5, background: d.hit ? "var(--amber)" : "var(--net-black)", border: `1px solid ${d.hit ? "var(--amber)" : "var(--line)"}` }} />
          ))}
        </div>
      </Card>

      <Card>
        <SectionLabel>Today's missions</SectionLabel>
        <p style={{ fontSize: 12, color: "var(--chalk-dim)", marginTop: 2, marginBottom: 10 }}>
          Small novelty prompts to keep your brain engaged mid-workout. Optional — check them off if you do them.
        </p>
        {state.todayMissions.missions.map((m) => {
          const done = state.todayMissions.completed.includes(m);
          return (
            <button
              key={m}
              className="grl-btn grl-chip"
              onClick={() => toggleMission(m)}
              disabled={alreadyLoggedToday}
              style={{
                width: "100%", display: "flex", alignItems: "center", gap: 10, textAlign: "left",
                padding: "10px 12px", marginBottom: 8, borderRadius: 10,
                border: `1px solid ${done ? "var(--teal)" : "var(--line)"}`,
                background: done ? "rgba(63,167,150,0.12)" : "var(--net-black)",
                color: "var(--chalk)", cursor: alreadyLoggedToday ? "default" : "pointer",
                opacity: alreadyLoggedToday && !done ? 0.5 : 1,
              }}
            >
              <span style={{ width: 18, height: 18, borderRadius: 5, flexShrink: 0, border: `1.5px solid ${done ? "var(--teal)" : "var(--chalk-dim)"}`, background: done ? "var(--teal)" : "transparent", display: "flex", alignItems: "center", justifyContent: "center" }}>
                {done && <Check size={12} color="var(--net-black)" strokeWidth={3} />}
              </span>
              <span style={{ fontSize: 13.5 }}>{m}</span>
            </button>
          );
        })}
      </Card>

      <Card>
        {alreadyLoggedToday ? (
          <div style={{ textAlign: "center", padding: "6px 0" }}>
            <Check size={22} color="var(--teal)" style={{ marginBottom: 6 }} />
            <div style={{ fontSize: 14, fontWeight: 600 }}>Logged for today</div>
            <div style={{ fontSize: 12, color: "var(--chalk-dim)", marginTop: 2 }}>Nice work. Come back tomorrow to keep the streak going.</div>
          </div>
        ) : (
          <>
            {!spinning && !lastReward && (
              <button className="grl-btn" onClick={logVisit} style={btnPrimary}>
                <Dumbbell size={18} /> Log gym visit
              </button>
            )}
            {spinning && (
              <div style={{ textAlign: "center" }}>
                <div style={{ fontSize: 11, color: "var(--chalk-dim)", marginBottom: 6, letterSpacing: "0.08em", textTransform: "uppercase" }}>Spinning reward…</div>
                <div className="grl-mono" style={reelStyle}>{spinLabel}</div>
              </div>
            )}
            {!spinning && lastReward && (
              <div style={{ textAlign: "center" }}>
                <Sparkles size={20} color={TIER_META[lastReward.tier].color} style={{ marginBottom: 4 }} />
                <div style={{ fontSize: 11, color: TIER_META[lastReward.tier].color, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em" }}>
                  {TIER_META[lastReward.tier].label} reward
                </div>
                <div className="grl-mono" style={{ ...reelStyle, borderColor: TIER_META[lastReward.tier].color }}>{lastReward.label}</div>
                <div style={{ fontSize: 12, color: "var(--chalk-dim)", marginTop: 8 }}>+{justEarned} points earned · streak updated</div>
                {shieldUsed && (
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 5, fontSize: 11.5, color: "var(--teal)", marginTop: 8 }}>
                    <Shield size={13} /> Streak shield used — missed a day, streak's still safe
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </Card>

      {recent.length > 0 && (
        <Card>
          <SectionLabel>Recent visits</SectionLabel>
          {recent.map((v, i) => (
            <div key={i} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "8px 0", borderBottom: i < recent.length - 1 ? "1px solid var(--line)" : "none" }}>
              <div>
                <div style={{ fontSize: 13 }}>{v.date}</div>
                <div style={{ fontSize: 11, color: "var(--chalk-dim)" }}>{v.reward.label}</div>
              </div>
              <div className="grl-scoreboard" style={{ fontSize: 20, color: "var(--amber)" }}>+{v.points}</div>
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}

const reelStyle = { display: "inline-block", minWidth: 200, padding: "10px 14px", border: "1px solid var(--amber)", borderRadius: 8, background: "var(--net-black)", fontSize: 13, color: "var(--chalk)" };
const btnPrimary = { width: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: 8, padding: "13px 0", borderRadius: 12, border: "none", background: "var(--amber)", color: "var(--net-black)", fontWeight: 700, fontSize: 14.5, cursor: "pointer" };

function Card({ children }) {
  return <div style={{ background: "var(--card)", border: "1px solid var(--line)", borderRadius: 14, padding: 14, marginBottom: 12 }}>{children}</div>;
}
function SectionLabel({ children }) {
  return <div style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", color: "var(--chalk-dim)" }}>{children}</div>;
}

function MissionsTab({ missionPool, addMission, removeMission }) {
  const [text, setText] = useState("");
  return (
    <Card>
      <SectionLabel>Mission pool</SectionLabel>
      <p style={{ fontSize: 12, color: "var(--chalk-dim)", marginTop: 2, marginBottom: 10 }}>
        Two of these get picked at random each day — novelty keeps a wandering brain engaged.
        These are attention prompts, not exercise programming; keep following your physio's plan for your knee.
      </p>
      {missionPool.map((m) => (
        <div key={m} style={rowStyle}>
          <span style={{ fontSize: 13, flex: 1 }}>{m}</span>
          <button className="grl-btn" onClick={() => removeMission(m)} style={iconBtn}><X size={14} color="var(--chalk-dim)" /></button>
        </div>
      ))}
      <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Add a new mini-mission…" style={inputStyle} />
        <button className="grl-btn" onClick={() => { addMission(text); setText(""); }} style={{ ...iconBtn, background: "var(--amber)", width: 38, height: 38 }}>
          <Plus size={16} color="var(--net-black)" />
        </button>
      </div>
    </Card>
  );
}

function RewardsTab({ rewardPool, addReward, removeReward }) {
  const [label, setLabel] = useState("");
  const [tier, setTier] = useState("small");
  const grouped = ["small", "medium", "large"];
  return (
    <Card>
      <SectionLabel>Reward pool</SectionLabel>
      <p style={{ fontSize: 12, color: "var(--chalk-dim)", marginTop: 2, marginBottom: 10 }}>
        After you log a visit, one of these gets picked at random — weighted toward small, with rare jackpots. Unpredictable rewards reinforce the habit better than fixed ones.
      </p>
      {grouped.map((t) => (
        <div key={t} style={{ marginBottom: 10 }}>
          <div style={{ fontSize: 10.5, fontWeight: 700, color: TIER_META[t].color, textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 4 }}>
            {TIER_META[t].label} · +{TIER_META[t].points}pts
          </div>
          {rewardPool.filter((r) => r.tier === t).map((r) => (
            <div key={r.id} style={rowStyle}>
              <span style={{ fontSize: 13, flex: 1 }}>{r.label}</span>
              <button className="grl-btn" onClick={() => removeReward(r.id)} style={iconBtn}><X size={14} color="var(--chalk-dim)" /></button>
            </div>
          ))}
        </div>
      ))}
      <div style={{ display: "flex", gap: 8, marginTop: 6 }}>
        <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Add a new reward…" style={inputStyle} />
        <select value={tier} onChange={(e) => setTier(e.target.value)} style={{ ...inputStyle, flex: "0 0 92px" }}>
          <option value="small">Small</option>
          <option value="medium">Medium</option>
          <option value="large">Jackpot</option>
        </select>
        <button className="grl-btn" onClick={() => { addReward(label, tier); setLabel(""); }} style={{ ...iconBtn, background: "var(--amber)", width: 38, height: 38 }}>
          <Plus size={16} color="var(--net-black)" />
        </button>
      </div>
    </Card>
  );
}

const rowStyle = { display: "flex", alignItems: "center", gap: 8, padding: "7px 0", borderBottom: "1px solid var(--line)" };
const iconBtn = { border: "1px solid var(--line)", background: "var(--net-black)", borderRadius: 8, width: 30, height: 30, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0 };
const inputStyle = { flex: 1, background: "var(--net-black)", border: "1px solid var(--line)", borderRadius: 8, padding: "9px 10px", color: "var(--chalk)", fontSize: 13, outline: "none" };

function TimerTab({ settings, onSave }) {
  const [work, setWork] = useState(settings.work);
  const [rest, setRest] = useState(settings.rest);
  const [rounds, setRounds] = useState(settings.rounds);
  const [running, setRunning] = useState(false);
  const [phase, setPhase] = useState("work");
  const [secondsLeft, setSecondsLeft] = useState(settings.work);
  const [round, setRound] = useState(1);
  const intervalRef = useRef(null);
  const audioCtxRef = useRef(null);

  function beep(freq) {
    try {
      if (!audioCtxRef.current) audioCtxRef.current = new (window.AudioContext || window.webkitAudioContext)();
      const ctx = audioCtxRef.current;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = freq;
      osc.connect(gain);
      gain.connect(ctx.destination);
      gain.gain.setValueAtTime(0.14, ctx.currentTime);
      osc.start();
      osc.stop(ctx.currentTime + 0.15);
    } catch (e) {}
  }

  useEffect(() => {
    if (!running) return undefined;
    intervalRef.current = setInterval(() => {
      setSecondsLeft((s) => {
        if (s > 1) return s - 1;
        if (phase === "work") {
          if (round >= rounds) {
            setPhase("done");
            setRunning(false);
            beep(660);
            return 0;
          }
          setPhase("rest");
          beep(440);
          return rest;
        } else {
          setRound((r) => r + 1);
          setPhase("work");
          beep(880);
          return work;
        }
      });
    }, 1000);
    return () => clearInterval(intervalRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, phase, rest, work, rounds]);

  function reset() {
    setRunning(false);
    setPhase("work");
    setSecondsLeft(work);
    setRound(1);
  }
  function saveAndReset() {
    onSave({ work, rest, rounds });
    setRunning(false);
    setPhase("work");
    setSecondsLeft(work);
    setRound(1);
  }

  const phaseColor = phase === "work" ? "var(--amber)" : phase === "rest" ? "var(--teal)" : "var(--gold)";
  const total = phase === "work" ? work : rest;
  const pct = phase === "done" ? 100 : Math.max(0, Math.min(100, ((total - secondsLeft) / total) * 100));

  return (
    <div>
      <Card>
        <SectionLabel>Interval timer</SectionLabel>
        <p style={{ fontSize: 12, color: "var(--chalk-dim)", marginTop: 2, marginBottom: 12 }}>
          External pacing removes "what do I do next" — just move when it beeps.
        </p>
        <div style={{ textAlign: "center", padding: "10px 0" }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: phaseColor, textTransform: "uppercase", letterSpacing: "0.1em" }}>
            {phase === "done" ? "Session complete" : phase}
          </div>
          <div className="grl-mono" style={{ fontSize: 56, color: "var(--chalk)", lineHeight: 1.1, margin: "4px 0" }}>{fmtTime(secondsLeft)}</div>
          <div style={{ fontSize: 12, color: "var(--chalk-dim)" }}>Round {Math.min(round, rounds)} / {rounds}</div>
          <div style={{ height: 6, background: "var(--net-black)", borderRadius: 999, marginTop: 10, overflow: "hidden" }}>
            <div style={{ height: "100%", width: `${pct}%`, background: phaseColor, transition: "width 1s linear" }} />
          </div>
        </div>
        <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
          <button className="grl-btn" onClick={() => setRunning((r) => !r)} disabled={phase === "done"} style={{ ...btnPrimary, opacity: phase === "done" ? 0.5 : 1 }}>
            {running ? <><Pause size={16} /> Pause</> : <><Play size={16} /> Start</>}
          </button>
          <button className="grl-btn" onClick={reset} style={{ ...iconBtn, width: 48, height: "auto" }}>
            <RotateCcw size={16} color="var(--chalk-dim)" />
          </button>
        </div>
      </Card>

      <Card>
        <SectionLabel>Settings (seconds)</SectionLabel>
        <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
          <NumField label="Work" value={work} onChange={setWork} />
          <NumField label="Rest" value={rest} onChange={setRest} />
          <NumField label="Rounds" value={rounds} onChange={setRounds} />
        </div>
        <button className="grl-btn" onClick={saveAndReset} style={{ ...btnPrimary, marginTop: 12, background: "var(--card)", border: "1px solid var(--amber)", color: "var(--amber)" }}>
          Save & reset timer
        </button>
      </Card>
    </div>
  );
}

function NumField({ label, value, onChange }) {
  return (
    <div style={{ flex: 1 }}>
      <div style={{ fontSize: 10.5, color: "var(--chalk-dim)", marginBottom: 4 }}>{label}</div>
      <input type="number" min={1} value={value} onChange={(e) => onChange(Math.max(1, Number(e.target.value) || 1))} style={{ ...inputStyle, width: "100%", textAlign: "center" }} />
    </div>
  );
}

function ResetFooter({ onReset }) {
  const [confirming, setConfirming] = useState(false);
  return (
    <div style={{ textAlign: "center", marginTop: 8 }}>
      {!confirming ? (
        <button onClick={() => setConfirming(true)} style={{ background: "none", border: "none", color: "var(--chalk-dim)", fontSize: 11, cursor: "pointer", textDecoration: "underline" }}>
          Reset all data
        </button>
      ) : (
        <div style={{ fontSize: 11, color: "var(--chalk-dim)" }}>
          Erase streak, points & history?{" "}
          <button onClick={() => { onReset(); setConfirming(false); }} style={{ background: "none", border: "none", color: "var(--coral)", cursor: "pointer", fontWeight: 700, textDecoration: "underline" }}>Yes, reset</button>{" "}
          ·{" "}
          <button onClick={() => setConfirming(false)} style={{ background: "none", border: "none", color: "var(--chalk-dim)", cursor: "pointer", textDecoration: "underline" }}>Cancel</button>
        </div>
      )}
    </div>
  );
}

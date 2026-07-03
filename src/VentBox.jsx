import { useRef, useState, useEffect } from "react";

const MOODS = [
  { emoji: "😤", label: "Angry" },
  { emoji: "😢", label: "Sad" },
  { emoji: "😰", label: "Anxious" },
  { emoji: "😩", label: "Overwhelmed" },
];

const GRATITUDE_MOODS = [
  { emoji: "😊", label: "Peaceful" },
  { emoji: "🥹", label: "Touched" },
  { emoji: "😌", label: "Content" },
  { emoji: "🤩", label: "Inspired" },
];

const DAILY_PROMPTS = [
  "What's been weighing on your mind lately?",
  "What do you wish you could say but can't?",
  "What's frustrating you the most right now?",
  "What are you afraid to admit to yourself?",
  "What do you need to let go of today?",
  "What's draining your energy lately?",
  "What do you wish people understood about you?",
];

const GRATITUDE_PROMPTS = [
  "What made you smile today?",
  "Who are you grateful for right now?",
  "What's one small thing that went well today?",
  "What's something beautiful you noticed lately?",
  "What are you proud of this week?",
  "What do you have that money can't buy?",
  "What's a simple pleasure you enjoyed recently?",
];

const AFFIRMATIONS = [
  "You are stronger than you think.",
  "This feeling is temporary. You will get through it.",
  "You are not your thoughts. You are not your pain.",
  "Letting go takes courage. You just did that.",
  "You deserve peace. Keep going.",
  "Every storm runs out of rain.",
  "You are enough, exactly as you are.",
  "Healing is not linear. Be gentle with yourself.",
];

const GRATITUDE_AFFIRMATIONS = [
  "Gratitude turns what we have into enough.",
  "You noticed the light today. That matters.",
  "A grateful heart is a magnet for miracles.",
  "You are surrounded by more good than you know.",
  "Counting blessings multiplies them.",
];

const BADGES = [
  { id: "first_burn", emoji: "🌱", label: "First Burn", desc: "Burned your first vent", check: (s) => s.burnCount >= 1 },
  { id: "on_fire", emoji: "🔥", label: "On Fire", desc: "Burned 10 vents", check: (s) => s.burnCount >= 10 },
  { id: "zen_master", emoji: "🧘", label: "Zen Master", desc: "Completed breathing 5 times", check: (s) => s.breathCount >= 5 },
  { id: "week_warrior", emoji: "💪", label: "Week Warrior", desc: "Burned 7 days in a row", check: (s) => s.streak >= 7 },
  { id: "grateful_soul", emoji: "🌿", label: "Grateful Soul", desc: "Used gratitude mode 3 times", check: (s) => s.gratitudeCount >= 3 },
  { id: "letting_go", emoji: "🕊️", label: "Letting Go", desc: "Burned 5 vents", check: (s) => s.burnCount >= 5 },
];

const STATS_KEY = "ventbox-stats";
const BLANK_STATS = {
  burnCount: 0, breathCount: 0, streak: 0,
  gratitudeCount: 0, lastBurnDate: null, unlockedBadges: [],
};

// 8px-based spacing scale used everywhere below, so gaps/padding read as
// intentional multiples rather than one-off numbers.
const SP = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 };

// Torn-paper edge, mirrored top and bottom, for the note card
const NOTE_CLIP =
  "polygon(" +
  "0% 4%,4% 0%,8% 3%,12% 1%,16% 4%,20% 0%,24% 3%,28% 1%,32% 4%,36% 0%,40% 3%,44% 1%,48% 4%,52% 0%,56% 3%,60% 1%,64% 4%,68% 0%,72% 3%,76% 1%,80% 4%,84% 0%,88% 3%,92% 1%,96% 4%,100% 0%," +
  "100% 96%,96% 100%,92% 97%,88% 100%,84% 97%,80% 100%,76% 97%,72% 100%,68% 97%,64% 100%,60% 97%,56% 100%,52% 97%,48% 100%,44% 97%,40% 100%,36% 97%,32% 100%,28% 97%,24% 100%,20% 97%,16% 100%,12% 97%,8% 100%,4% 97%,0% 100%" +
  ")";

// --- Calendar-day-safe date helpers (fixes DST/timezone bugs from raw ms math) ---
function dayKey(date) {
  const d = new Date(date);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}
function daysBetweenKeys(fromKey, toKey) {
  const [fy, fm, fd] = fromKey.split("-").map(Number);
  const [ty, tm, td] = toKey.split("-").map(Number);
  const fromUTC = Date.UTC(fy, fm, fd);
  const toUTC = Date.UTC(ty, tm, td);
  return Math.round((toUTC - fromUTC) / 86400000);
}

function GlobalStyle() {
  return (
    <style>{`
      @import url('https://fonts.googleapis.com/css2?family=Fraunces:ital,wght@0,500;0,600;0,700;1,500;1,600&family=Inter:wght@400;500;600;700&family=IBM+Plex+Mono:wght@500&display=swap');
      @keyframes vb-pulse {
        0%, 100% { box-shadow: 0 0 0 0 var(--vb-glow); }
        50% { box-shadow: 0 0 26px 6px var(--vb-glow); }
      }
      @keyframes vb-flicker {
        0%, 100% { opacity: 1; }
        45% { opacity: 0.82; }
        50% { opacity: 1; }
        78% { opacity: 0.9; }
      }
      @keyframes vb-float {
        0%, 100% { transform: translateY(0px) rotate(var(--vb-rot)); }
        50% { transform: translateY(-5px) rotate(var(--vb-rot)); }
      }
      @keyframes vb-fade-in {
        from { opacity: 0; transform: translateY(-4px); }
        to { opacity: 1; transform: translateY(0); }
      }
      .vb-note { animation: vb-float 6s ease-in-out infinite; }
      .vb-flame { animation: vb-flicker 2.6s ease-in-out infinite; display: inline-block; }
      .vb-burn-btn { animation: vb-pulse 2.4s ease-in-out infinite; }
      .vb-burn-btn:disabled { animation: none; }
      .vb-textarea::placeholder { color: #8a7a5c; font-style: italic; }
      .vb-textarea { caret-color: currentColor; }
      .vb-ghost-btn:hover { border-color: var(--vb-accent) !important; color: var(--vb-accent) !important; background: rgba(255,255,255,0.035) !important; }
      .vb-mood-tile:hover .vb-mood-head { transform: scale(1.06); }
      .vb-panel-enter { animation: vb-fade-in 0.18s ease-out; }

      /* Accessibility: visible keyboard focus everywhere interactive */
      .vb-ghost-btn:focus-visible,
      .vb-burn-btn:focus-visible,
      .vb-mood-tile:focus-visible .vb-mood-head,
      .vb-textarea:focus-visible,
      .vb-icon-btn:focus-visible {
        outline: 2px solid var(--vb-accent);
        outline-offset: 3px;
      }

      @media (prefers-reduced-motion: reduce) {
        .vb-note, .vb-flame, .vb-burn-btn, .vb-panel-enter {
          animation: none !important;
        }
      }
    `}</style>
  );
}

// Single reusable AudioContext lifecycle: closes any previous context before
// opening a new one, and cleans up on unmount, instead of leaking a new
// AudioContext into memory on every burn.
function useCrackleSound() {
  const audioCtxRef = useRef(null);
  const stopTimeoutRef = useRef(null);

  const stopFire = () => {
    if (stopTimeoutRef.current) {
      clearTimeout(stopTimeoutRef.current);
      stopTimeoutRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
  };

  const playFire = () => {
    stopFire(); // guarantee no orphaned context from a previous burn
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    audioCtxRef.current = ctx;

    const playClick = (time) => {
      const buf = ctx.createBuffer(1, ctx.sampleRate * 0.05, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++)
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.01));
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(Math.random() * 0.3 + 0.05, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.05);
      src.connect(gain);
      gain.connect(ctx.destination);
      src.start(time);
    };
    for (let i = 0; i < 60; i++) playClick(ctx.currentTime + Math.random() * 4);

    stopTimeoutRef.current = setTimeout(stopFire, 4500);
  };

  useEffect(() => stopFire, []); // close context if component unmounts mid-burn

  return { playFire, stopFire };
}

function FireCanvas({ canvasRef }) {
  return (
    <canvas ref={canvasRef} width={520} height={220} style={{
      borderRadius: 18, background: "#150f0a", width: "100%",
      maxWidth: 520, border: "1px solid #3a2416",
      boxShadow: "inset 0 0 50px rgba(213,87,42,0.12), 0 18px 40px rgba(0,0,0,0.5)",
    }} />
  );
}

function GratitudeCanvas({ canvasRef }) {
  return (
    <canvas ref={canvasRef} width={520} height={220} style={{
      borderRadius: 18, background: "#0e1409", width: "100%",
      maxWidth: 520, border: "1px solid #2c3620",
      boxShadow: "inset 0 0 50px rgba(232,183,78,0.10), 0 18px 40px rgba(0,0,0,0.5)",
    }} />
  );
}

function BreathingExercise({ onDone, accent }) {
  const [phase, setPhase] = useState("inhale");
  const [count, setCount] = useState(4);
  const [round, setRound] = useState(1);
  const totalRounds = 3;

  useEffect(() => {
    if (count === 0) {
      if (phase === "inhale") { setPhase("hold"); setCount(4); }
      else if (phase === "hold") { setPhase("exhale"); setCount(6); }
      else if (phase === "exhale") {
        if (round >= totalRounds) { onDone(); return; }
        setRound(r => r + 1); setPhase("inhale"); setCount(4);
      }
      return;
    }
    const t = setTimeout(() => setCount(c => c - 1), 1000);
    return () => clearTimeout(t);
  }, [count, phase, round]);

  const phaseColor = phase === "inhale" ? "#6fa8d8" : phase === "hold" ? "#b78fd8" : "#7cc79a";
  const phaseText = phase === "inhale" ? "Breathe in..." : phase === "hold" ? "Hold..." : "Breathe out...";
  const circleSize = phase === "exhale" ? 84 : 128;

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: SP.xl }}>
      <p style={{ color: "#8a7a5c", fontSize: 14, fontFamily: "Inter, sans-serif", margin: 0 }}>
        Take a moment — round {round} of {totalRounds}
      </p>
      <div
        role="status"
        aria-label={`${phaseText} ${count}`}
        style={{
          width: circleSize, height: circleSize, borderRadius: "50%",
          background: phaseColor + "1e", border: `2px solid ${phaseColor}`,
          display: "flex", alignItems: "center", justifyContent: "center",
          transition: "all 1s ease", boxShadow: `0 0 34px ${phaseColor}44`,
        }}>
        <span style={{ fontSize: 30, fontWeight: 600, color: phaseColor, fontFamily: "Fraunces, serif" }}>{count}</span>
      </div>
      <p style={{ color: phaseColor, fontSize: 19, fontWeight: 500, fontFamily: "Fraunces, serif", fontStyle: "italic", margin: 0 }}>{phaseText}</p>
      <button onClick={onDone} className="vb-ghost-btn" style={{
        background: "transparent", border: "1px solid #3a3226",
        color: "#a89777", borderRadius: 8, padding: "0.4rem 1rem",
        fontSize: 13, cursor: "pointer", fontFamily: "Inter, sans-serif",
        transition: "all 0.2s",
      }}>Skip breathing</button>
    </div>
  );
}

// Focusable-element query used by the badge popup's Tab trap. Kept minimal —
// this dialog only ever contains one button, but written generically so it
// keeps working if more focusable elements are added later.
const FOCUSABLE_SELECTOR =
  'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

function BadgePopup({ badge, onClose, accent, accentLight, remaining }) {
  const dialogRef = useRef(null);

  // Focus the dialog on open, let Escape close it, and trap Tab focus inside
  // the dialog so keyboard users can't tab out to the page behind it.
  useEffect(() => {
    dialogRef.current?.focus();
    const onKeyDown = (e) => {
      if (e.key === "Escape") { onClose(); return; }
      if (e.key !== "Tab" || !dialogRef.current) return;

      const focusable = Array.from(
        dialogRef.current.querySelectorAll(FOCUSABLE_SELECTOR)
      ).filter(el => !el.disabled && el.tabIndex !== -1);
      if (focusable.length === 0) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;

      if (e.shiftKey && (active === first || active === dialogRef.current)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="vb-badge-title"
      ref={dialogRef}
      tabIndex={-1}
      style={{
        position: "fixed", top: 0, left: 0, right: 0, bottom: 0,
        background: "rgba(8,6,4,0.88)", display: "flex", alignItems: "center",
        justifyContent: "center", zIndex: 100, outline: "none",
        padding: SP.lg,
      }}>
      <div style={{
        background: "#1c150e", border: "1px solid #3a2f22", borderRadius: 22,
        padding: `${SP.xxl}px ${SP.xxxl}px`, textAlign: "center", maxWidth: 320,
        boxShadow: `0 0 70px ${accent}33`,
      }}>
        <div style={{
          width: 92, height: 92, borderRadius: "50%", margin: `0 auto ${SP.lg}px`,
          display: "flex", alignItems: "center", justifyContent: "center",
          background: `radial-gradient(circle, ${accent}33, transparent 70%)`,
          border: `1.5px solid ${accent}88`,
        }}>
          <span style={{ fontSize: 44 }}>{badge.emoji}</span>
        </div>
        <p style={{ color: accentLight, fontSize: 11, letterSpacing: 2.5, textTransform: "uppercase", margin: `0 0 ${SP.sm}px`, fontFamily: "Inter, sans-serif", fontWeight: 600 }}>Achievement unlocked</p>
        <h2 id="vb-badge-title" style={{ color: "#f0e6d2", fontSize: 24, fontWeight: 600, margin: `0 0 ${SP.sm}px`, fontFamily: "Fraunces, serif" }}>{badge.label}</h2>
        <p style={{ color: "#a89777", fontSize: 14, lineHeight: 1.6, margin: `0 0 ${SP.lg}px`, fontFamily: "Inter, sans-serif" }}>{badge.desc}</p>
        {remaining > 0 && (
          <p style={{ color: "#8a7a5c", fontSize: 12, margin: `0 0 ${SP.md}px`, fontFamily: "IBM Plex Mono, monospace" }}>
            +{remaining} more unlocked
          </p>
        )}
        <button onClick={onClose} className="vb-ghost-btn" style={{
          background: `linear-gradient(135deg, ${accent}, ${accentLight})`,
          color: "#1c150e", border: "none", borderRadius: 10,
          padding: "0.65rem 2.1rem", fontSize: 15, fontWeight: 700, cursor: "pointer",
          fontFamily: "Inter, sans-serif",
        }}>{remaining > 0 ? "Next" : "Got it"}</button>
      </div>
    </div>
  );
}

function BadgesPanel({ stats, accent }) {
  return (
    <div className="vb-panel-enter" style={{
      display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(76px, 1fr))",
      gap: SP.lg, width: "100%",
    }}>
      {BADGES.map(badge => {
        const unlocked = badge.check(stats);
        return (
          <div key={badge.id} title={badge.desc} style={{
            display: "flex", flexDirection: "column", alignItems: "center",
            gap: SP.xs,
          }}>
            <div style={{
              width: 52, height: 52, borderRadius: "50%",
              display: "flex", alignItems: "center", justifyContent: "center",
              background: unlocked ? `radial-gradient(circle, ${accent}2e, transparent 70%)` : "#171310",
              border: unlocked ? `1.5px solid ${accent}77` : "1px solid #2a2318",
              opacity: unlocked ? 1 : 0.38,
            }}>
              <span style={{ fontSize: 22, filter: unlocked ? "none" : "grayscale(1)" }}>{badge.emoji}</span>
            </div>
            <span style={{ fontSize: 10.5, color: unlocked ? accent : "#8a7a5c", textAlign: "center", fontWeight: 600, fontFamily: "Inter, sans-serif", letterSpacing: 0.3 }}>{badge.label}</span>
          </div>
        );
      })}
    </div>
  );
}

// Lightweight confirm dialog reused for anything that could destroy an
// unsaved draft (currently: switching Vent/Gratitude mode mid-write, and
// resetting progress). Focuses itself on open, closes on Escape, and traps
// Tab focus inside the dialog.
function ConfirmDialog({ message, confirmLabel, onConfirm, onCancel }) {
  const dialogRef = useRef(null);
  const cancelBtnRef = useRef(null);

  useEffect(() => {
    cancelBtnRef.current?.focus();
    const onKeyDown = (e) => {
      if (e.key === "Escape") { onCancel(); return; }
      if (e.key !== "Tab" || !dialogRef.current) return;

      const focusable = Array.from(
        dialogRef.current.querySelectorAll(FOCUSABLE_SELECTOR)
      ).filter(el => !el.disabled && el.tabIndex !== -1);
      if (focusable.length === 0) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;

      if (e.shiftKey && (active === first || active === dialogRef.current)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onCancel]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-describedby="vb-confirm-message"
      ref={dialogRef}
      tabIndex={-1}
      style={{
        position: "fixed", top: 0, left: 0, right: 0, bottom: 0,
        background: "rgba(8,6,4,0.88)", display: "flex", alignItems: "center",
        justifyContent: "center", zIndex: 100, outline: "none", padding: SP.lg,
      }}>
      <div style={{
        background: "#1c150e", border: "1px solid #3a2f22", borderRadius: 18,
        padding: `${SP.xl}px ${SP.xxl}px`, textAlign: "center", maxWidth: 320,
      }}>
        <p id="vb-confirm-message" style={{ color: "#e2d4b2", fontSize: 14.5, lineHeight: 1.6, margin: `0 0 ${SP.lg}px`, fontFamily: "Inter, sans-serif" }}>
          {message}
        </p>
        <div style={{ display: "flex", gap: SP.sm, justifyContent: "center" }}>
          <button ref={cancelBtnRef} className="vb-ghost-btn" style={{
            background: "transparent", border: "1px solid #332619", color: "#a89777",
            borderRadius: 8, padding: "0.5rem 1.2rem", fontSize: 13, cursor: "pointer", fontFamily: "Inter, sans-serif",
          }} onClick={onCancel}>Cancel</button>
          <button className="vb-ghost-btn" style={{
            background: "transparent", border: "1px solid #4a3d2c", color: "#c9bb9c",
            borderRadius: 8, padding: "0.5rem 1.2rem", fontSize: 13, cursor: "pointer", fontFamily: "Inter, sans-serif",
          }} onClick={onConfirm}>{confirmLabel}</button>
        </div>
      </div>
    </div>
  );
}

// Small icon-style utility button used in the header bar (badges / reset).
// Kept visually quiet so it doesn't compete with the primary mode toggle.
function IconTextButton({ onClick, children, active, style }) {
  return (
    <button
      className="vb-ghost-btn vb-icon-btn"
      onClick={onClick}
      aria-pressed={active}
      style={{
        background: active ? "rgba(255,255,255,0.04)" : "transparent",
        border: "1px solid #332619", color: "#a89777", borderRadius: 8,
        padding: "6px 12px", fontSize: 12.5, cursor: "pointer",
        fontFamily: "Inter, sans-serif", fontWeight: 500,
        display: "flex", alignItems: "center", gap: 6,
        ...style,
      }}>
      {children}
    </button>
  );
}

export default function VentBox() {
  const canvasRef = useRef(null);
  const [phase, setPhase] = useState("mood");
  const [mood, setMood] = useState(null);
  const [text, setText] = useState("");
  const [isGratitudeMode, setIsGratitudeMode] = useState(false);
  const [showBadges, setShowBadges] = useState(false);
  const [badgeQueue, setBadgeQueue] = useState([]);
  const [affirmation, setAffirmation] = useState("");
  const [timerOn, setTimerOn] = useState(false);
  const [timeLeft, setTimeLeft] = useState(300);
  const [statsLoaded, setStatsLoaded] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [showModeSwitchConfirm, setShowModeSwitchConfirm] = useState(false);

  const [stats, setStats] = useState(BLANK_STATS);

  const { playFire } = useCrackleSound();
  const animationTokenRef = useRef(0);
  const rafIdRef = useRef(null); // tracks the active requestAnimationFrame so it can be cancelled on unmount
  const timerRef = useRef(null);
  const textRef = useRef(""); // always holds the latest text, so the timer never burns a stale draft
  const statsRef = useRef(stats); // always holds the latest stats, for the same reason

  useEffect(() => { textRef.current = text; }, [text]);
  useEffect(() => { statsRef.current = stats; }, [stats]);

  // Load persisted stats once on mount.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const result = await window.storage.get(STATS_KEY, false);
        if (!cancelled && result && result.value) {
          const parsed = JSON.parse(result.value);
          setStats(prev => ({ ...prev, ...parsed }));
        }
      } catch (e) {
        // no saved stats yet, or storage unavailable — start fresh
      } finally {
        if (!cancelled) setStatsLoaded(true);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  // Persist stats whenever they change (after the initial load completes,
  // so we don't immediately overwrite saved data with the blank defaults).
  useEffect(() => {
    if (!statsLoaded) return;
    (async () => {
      try {
        await window.storage.set(STATS_KEY, JSON.stringify(stats), false);
      } catch (e) {
        // ignore save errors — worst case, this session's progress isn't persisted
      }
    })();
  }, [stats, statsLoaded]);

  // Cancel any in-flight particle animation frame if the component unmounts
  // mid-burn, so it doesn't keep drawing to a detached canvas.
  useEffect(() => {
    return () => {
      if (rafIdRef.current !== null) cancelAnimationFrame(rafIdRef.current);
      animationTokenRef.current++; // invalidate any pending spawn/animate closures
    };
  }, []);

  const currentMoods = isGratitudeMode ? GRATITUDE_MOODS : MOODS;

  const dailyPrompt = isGratitudeMode
    ? GRATITUDE_PROMPTS[new Date().getDay() % GRATITUDE_PROMPTS.length]
    : DAILY_PROMPTS[new Date().getDay() % DAILY_PROMPTS.length];

  // Queue every newly-unlocked badge instead of only surfacing one, so a
  // single action that satisfies two badges at once doesn't silently drop one.
  const checkBadges = (newStats) => {
    const justUnlocked = BADGES.filter(
      b => !newStats.unlockedBadges.includes(b.id) && b.check(newStats)
    );
    if (justUnlocked.length > 0) {
      const updated = {
        ...newStats,
        unlockedBadges: [...newStats.unlockedBadges, ...justUnlocked.map(b => b.id)],
      };
      setStats(updated);
      setBadgeQueue(q => [...q, ...justUnlocked]);
    }
  };

  const closeBadgePopup = () => setBadgeQueue(q => q.slice(1));

  useEffect(() => {
    if (timerOn && phase === "write") {
      timerRef.current = setInterval(() => {
        setTimeLeft(t => {
          if (t <= 1) {
            clearInterval(timerRef.current);
            setTimerOn(false); // always turn the timer off on expiry, regardless of what happens next
            if (textRef.current.trim()) {
              handleBurn(textRef.current);
            }
            // else: nothing was written — timer just stops instead of freezing at 0:00
            return 300;
          }
          return t - 1;
        });
      }, 1000);
    }
    return () => clearInterval(timerRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timerOn, phase]);

  const formatTime = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

  // Unified particle system for both burn (fire) and release (gratitude) animations,
  // parameterized instead of duplicated. A token guards against a stale animation
  // loop (e.g. from quickly switching modes mid-burn) still drawing after a newer
  // one has started.
  const PARTICLE_CONFIGS = {
    fire: {
      background: "rgba(21,15,10,0.25)",
      colorFn: () => `hsl(${Math.random() * 40 + 5}, 100%, ${Math.random() * 30 + 45}%)`,
      fallbackChar: "",
      charChance: 0.6,
      alwaysGlow: false,
      glowChance: 0.4,
      gravity: -0.03,
      wobbleSpeed: 0.12,
      wobbleAmp: 0.8,
      vxSpread: 2,
      vyBase: 1,
      vySpread: 3,
      decayMin: 0.006,
      decaySpread: 0.01,
      sizeMin: 8,
      sizeSpread: 8,
      initialCount: 120,
      spawnBatch: 6,
      spawnIntervalMs: 60,
      spawnDurationMs: 3500,
    },
    gratitude: {
      background: "rgba(14,20,9,0.2)",
      colorFn: (colors) => colors[Math.floor(Math.random() * colors.length)],
      colors: ["#e8b74e", "#f2cf7c", "#d8ad4a", "#a8c283", "#7c9a5d", "#fff6e0"],
      fallbackChar: "✨",
      charChance: 0.7,
      alwaysGlow: true,
      glowChance: 1,
      gravity: 0,
      wobbleSpeed: 0.08,
      wobbleAmp: 0.4,
      vxSpread: 1.2,
      vyBase: 0.5,
      vySpread: 2,
      decayMin: 0.004,
      decaySpread: 0.007,
      sizeMin: 8,
      sizeSpread: 6,
      initialCount: 100,
      spawnBatch: 5,
      spawnIntervalMs: 80,
      spawnDurationMs: 4000,
    },
  };

  const spawnParticles = (canvas, inputText, mode) => {
    const cfg = PARTICLE_CONFIGS[mode];
    const myToken = ++animationTokenRef.current;
    const ctx = canvas.getContext("2d");
    const w = canvas.width; const h = canvas.height;
    const chars = inputText.split("").filter(c => c.trim());
    let particles = [];
    let spawning = true;
    let spawnIntervalId = null;
    let spawnStopTimeoutId = null;

    const pickColor = () => cfg.colorFn(cfg.colors);

    const createParticle = (x, y) => ({
      x, y,
      char: chars[Math.floor(Math.random() * chars.length)] || cfg.fallbackChar,
      vx: (Math.random() - 0.5) * cfg.vxSpread,
      vy: -(Math.random() * cfg.vySpread + cfg.vyBase),
      life: 1,
      decay: Math.random() * cfg.decaySpread + cfg.decayMin,
      size: Math.random() * cfg.sizeSpread + cfg.sizeMin,
      wobble: Math.random() * Math.PI * 2,
      color: pickColor(),
      isChar: Math.random() < cfg.charChance,
      glow: cfg.alwaysGlow || Math.random() < cfg.glowChance,
    });

    for (let i = 0; i < cfg.initialCount; i++)
      particles.push(createParticle(w * 0.1 + Math.random() * w * 0.8, h * 0.55 + Math.random() * h * 0.45));

    spawnIntervalId = setInterval(() => {
      if (myToken !== animationTokenRef.current || !spawning) { clearInterval(spawnIntervalId); return; }
      for (let i = 0; i < cfg.spawnBatch; i++)
        particles.push(createParticle(w * 0.12 + Math.random() * w * 0.76, h * 0.65 + Math.random() * h * 0.35));
    }, cfg.spawnIntervalMs);
    spawnStopTimeoutId = setTimeout(() => { spawning = false; }, cfg.spawnDurationMs);

    const animate = () => {
      if (myToken !== animationTokenRef.current) {
        // superseded by a newer burn/release, or the component unmounted —
        // stop quietly and release the timers so nothing keeps ticking.
        clearInterval(spawnIntervalId);
        clearTimeout(spawnStopTimeoutId);
        return;
      }
      ctx.fillStyle = cfg.background; ctx.fillRect(0, 0, w, h);
      particles = particles.filter(p => p.life > 0);
      particles.forEach(p => {
        p.wobble += cfg.wobbleSpeed; p.x += p.vx + Math.sin(p.wobble) * cfg.wobbleAmp;
        p.y += p.vy; p.vy += cfg.gravity; p.life -= p.decay;
        ctx.save(); ctx.globalAlpha = Math.max(0, p.life);
        if (p.glow) { ctx.shadowBlur = 12; ctx.shadowColor = p.color; }
        if (p.isChar) {
          ctx.fillStyle = p.color; ctx.font = `${p.size}px sans-serif`;
          ctx.fillText(p.char, p.x, p.y);
        } else {
          ctx.beginPath(); ctx.arc(p.x, p.y, p.size * 0.4, 0, Math.PI * 2);
          ctx.fillStyle = p.color; ctx.fill();
        }
        ctx.restore();
      });
      if (particles.length > 0 || spawning) {
        rafIdRef.current = requestAnimationFrame(animate);
      } else {
        rafIdRef.current = null;
        setTimeout(() => { if (myToken === animationTokenRef.current) setPhase("done"); }, 500);
      }
    };
    rafIdRef.current = requestAnimationFrame(animate);
  };

  // Accepts an optional override so the timer's auto-burn can pass the freshest
  // text (via textRef) instead of relying on a possibly-stale closure. Reads
  // from statsRef (not the `stats` state variable) for the same reason: if
  // stats changed while the timer was counting down, this always sees the
  // latest values instead of a snapshot from whenever this render happened.
  const handleBurn = (overrideText) => {
    const activeText = overrideText ?? text;
    if (!activeText.trim()) return;
    clearInterval(timerRef.current);

    const currentStats = statsRef.current;
    const todayKey = dayKey(new Date());
    const lastKey = currentStats.lastBurnDate;
    let newStreak;
    if (!lastKey) newStreak = 1;
    else {
      const diff = daysBetweenKeys(lastKey, todayKey);
      if (diff === 0) newStreak = currentStats.streak;
      else if (diff === 1) newStreak = currentStats.streak + 1;
      else newStreak = 1;
    }

    const newGratitudeCount = isGratitudeMode ? currentStats.gratitudeCount + 1 : currentStats.gratitudeCount;
    const newBurnCount = isGratitudeMode ? currentStats.burnCount : currentStats.burnCount + 1;

    const newStats = {
      ...currentStats,
      burnCount: newBurnCount,
      gratitudeCount: newGratitudeCount,
      streak: newStreak,
      lastBurnDate: todayKey,
    };
    setStats(newStats);
    checkBadges(newStats);

    const affirmList = isGratitudeMode ? GRATITUDE_AFFIRMATIONS : AFFIRMATIONS;
    setAffirmation(affirmList[Math.floor(Math.random() * affirmList.length)]);
    setPhase("burning");

    if (!isGratitudeMode) {
      try {
        playFire(); // creating an AudioContext outside a user gesture (e.g. the
                     // timer auto-burn) can throw in some browsers — never let
                     // that block the actual release/reset flow.
      } catch (e) {
        // silently skip the crackle sound this time
      }
    }

    setTimeout(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      spawnParticles(canvas, activeText, isGratitudeMode ? "gratitude" : "fire");
    }, 100);
  };

  const handleReset = () => {
    setText(""); setMood(null); setPhase("mood");
    setTimerOn(false); setTimeLeft(300);
  };

  const handleBreathingDone = () => {
    const newStats = { ...statsRef.current, breathCount: statsRef.current.breathCount + 1 };
    setStats(newStats);
    checkBadges(newStats);
    setPhase("write");
  };

  const handleResetProgress = async () => {
    setStats(BLANK_STATS);
    setBadgeQueue([]);
    setShowResetConfirm(false);
    try {
      await window.storage.set(STATS_KEY, JSON.stringify(BLANK_STATS), false);
    } catch (e) {
      // ignore — the in-memory reset still took effect this session
    }
  };

  // Switching modes wipes the draft (mood/text/phase all reset). If there's
  // unsaved writing, confirm first instead of silently discarding it.
  const performModeSwitch = () => {
    setIsGratitudeMode(g => !g);
    setPhase("mood");
    setText("");
    setMood(null);
    setTimerOn(false);
    setTimeLeft(300);
    setShowModeSwitchConfirm(false);
  };

  const handleModeToggleClick = () => {
    if (phase === "write" && text.trim()) {
      setShowModeSwitchConfirm(true);
    } else {
      performModeSwitch();
    }
  };

  const isGratitude = isGratitudeMode;
  const newBadge = badgeQueue[0] || null;
  const hasProgress = stats.burnCount > 0 || stats.gratitudeCount > 0 || stats.breathCount > 0;

  // --- Design tokens ---
  const accent = isGratitude ? "#d8ad4a" : "#d5572a";
  const accentLight = isGratitude ? "#f2cf7c" : "#f2884f";
  const secondary = isGratitude ? "#8ca86a" : "#e8875a";
  const pageBg = isGratitude
    ? "radial-gradient(circle, rgba(255,255,255,0.025) 0.6px, transparent 1.2px) 0 0 / 3px 3px, radial-gradient(ellipse 900px 460px at 50% -8%, rgba(232,183,78,0.20), transparent 62%), radial-gradient(ellipse 700px 420px at 50% 108%, rgba(124,154,93,0.14), transparent 60%), #0d1109"
    : "radial-gradient(circle, rgba(255,255,255,0.025) 0.6px, transparent 1.2px) 0 0 / 3px 3px, radial-gradient(ellipse 900px 520px at 50% 118%, rgba(213,87,42,0.30), transparent 62%), #120e0b";
  const paper = "#ede2c8";
  const paperDark = "#e2d4b2";
  const ink = "#2b2318";
  const inkFaint = "#a89777";
  const borderFaint = isGratitude ? "#2a3320" : "#332619";

  const fontDisplay = "'Fraunces', Georgia, serif";
  const fontBody = "'Inter', sans-serif";
  const fontMono = "'IBM Plex Mono', monospace";

  const s = {
    wrapper: {
      minHeight: "100vh", display: "flex", flexDirection: "column",
      alignItems: "center", justifyContent: "center",
      padding: `${SP.xxxl}px ${SP.lg}px`,
      background: pageBg, fontFamily: fontBody,
      transition: "background 0.6s ease",
      "--vb-accent": accent,
      "--vb-glow": accent + "55",
    },
    eyebrow: {
      fontFamily: fontBody, fontSize: 11, letterSpacing: 3.5,
      textTransform: "uppercase", color: inkFaint, fontWeight: 600, opacity: 0.95,
    },
    modeToggle: {
      display: "flex", alignItems: "center", gap: 7,
      background: "transparent", border: `1px solid ${borderFaint}`,
      borderRadius: 20, padding: "8px 18px", cursor: "pointer",
      fontSize: 13, color: "#c9bb9c", fontFamily: fontBody, fontWeight: 600,
      transition: "all 0.2s",
    },
    stage: {
      width: "100%", maxWidth: 620, display: "flex", flexDirection: "column",
      alignItems: "center", gap: SP.xl,
      background: isGratitude
        ? "linear-gradient(180deg, rgba(255,255,255,0.03), rgba(0,0,0,0.12)), #12180c"
        : "linear-gradient(180deg, rgba(255,255,255,0.03), rgba(0,0,0,0.12)), #180f0a",
      border: `1px solid ${accent}2e`,
      borderRadius: 28,
      padding: "clamp(1.75rem, 5vw, 2.5rem) clamp(1.25rem, 5vw, 2.25rem)",
      boxShadow: `0 40px 90px rgba(0,0,0,0.55), 0 0 0 1px rgba(0,0,0,0.3), inset 0 1px 0 rgba(255,255,255,0.045)`,
    },
    burnBtn: (active) => ({
      background: active ? `linear-gradient(135deg, ${accent}, ${accentLight})` : "#211a12",
      color: active ? "#1a1209" : "#8a7a5c", border: "none", borderRadius: 12,
      padding: "0.95rem 2.8rem", fontSize: 15.5, fontWeight: 700,
      cursor: active ? "pointer" : "not-allowed", fontFamily: fontBody,
      letterSpacing: 0.3,
    }),
  };

  return (
    <div style={s.wrapper}>
      <GlobalStyle />
      {newBadge && (
        <BadgePopup
          key={newBadge.id}
          badge={newBadge}
          onClose={closeBadgePopup}
          accent={accent}
          accentLight={accentLight}
          remaining={badgeQueue.length - 1}
        />
      )}

      {showModeSwitchConfirm && (
        <ConfirmDialog
          message="Switching modes will clear what you've written. It can't be recovered."
          confirmLabel="Switch anyway"
          onConfirm={performModeSwitch}
          onCancel={() => setShowModeSwitchConfirm(false)}
        />
      )}

      {showResetConfirm && (
        <ConfirmDialog
          message="Reset all progress? Streaks, badges, and counts can't be recovered after this."
          confirmLabel="Yes, reset"
          onConfirm={handleResetProgress}
          onCancel={() => setShowResetConfirm(false)}
        />
      )}

      <div style={s.stage}>

        {/* ---- Header: title block, then a single quiet utility row ---- */}
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: SP.sm, width: "100%" }}>
          <span style={s.eyebrow}>{isGratitude ? "A quiet ritual" : "A small ritual"}</span>
          <h1 style={{
            fontFamily: fontDisplay, fontSize: 40, fontWeight: 700,
            color: "#f2e9d6", margin: 0, display: "flex", alignItems: "center", gap: SP.sm,
            fontStyle: "italic", letterSpacing: "-0.5px", lineHeight: 1.05,
            textShadow: `0 0 46px ${accent}30`,
          }}>
            <span className="vb-flame">{isGratitude ? "🌿" : "🔥"}</span>
            {isGratitude ? "Gratitude Box" : "Vent Box"}
          </h1>
          <p style={{ color: "#a89777", textAlign: "center", maxWidth: 340, lineHeight: 1.6, margin: `${SP.xs}px 0 0`, fontSize: 14.5, fontFamily: fontBody, letterSpacing: 0.1 }}>
            {isGratitude ? "Write what lifts you. Let it rise into the light." : "Write it on paper. Hold it to the fire. Let it go."}
          </p>

          {/* single row: primary action left, quiet utilities right — replaces
              the old three-pill wrapping row */}
          <div style={{
            display: "flex", alignItems: "center", justifyContent: "space-between",
            width: "100%", marginTop: SP.lg, gap: SP.sm, flexWrap: "wrap",
          }}>
            <button className="vb-ghost-btn" style={s.modeToggle} onClick={handleModeToggleClick}>
              {isGratitude ? "🔥 Vent mode" : "🌿 Gratitude mode"}
            </button>
            <div style={{ display: "flex", gap: SP.sm }}>
              <IconTextButton onClick={() => setShowBadges(b => !b)} active={showBadges} style={{ borderRadius: 8 }}>
                ✦ Badges
              </IconTextButton>
              {hasProgress && (
                <IconTextButton onClick={() => setShowResetConfirm(true)} style={{ borderRadius: 8 }}>
                  ↺ Reset
                </IconTextButton>
              )}
            </div>
          </div>

          {showBadges && (
            <div id="vb-badges-panel" style={{ width: "100%", marginTop: SP.md }}>
              <BadgesPanel stats={stats} accent={accent} />
            </div>
          )}

          {(stats.burnCount > 0 || stats.gratitudeCount > 0) && (
            <span style={{
              background: "transparent", border: `1px solid ${accent}55`, borderRadius: 20,
              padding: "6px 16px", color: accentLight, fontSize: 12.5, fontFamily: fontMono,
              marginTop: SP.sm,
            }}>
              {isGratitude ? `${stats.gratitudeCount} gratitude entries` : `${stats.burnCount} vent${stats.burnCount !== 1 ? "s" : ""} burned`}
              {stats.streak > 1 && <span style={{ color: secondary }}>{` · ${stats.streak}-day streak`}</span>}
            </span>
          )}
        </div>

        {/* ---- Divider between header and the active phase content ---- */}
        <div style={{ width: "100%", height: 1, background: `linear-gradient(90deg, transparent, ${borderFaint}, transparent)` }} />

        {phase === "mood" && (
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: SP.xl, width: "100%" }}>
            <p style={{ color: "#a89777", fontSize: 14, margin: 0, fontFamily: fontBody }}>
              How are you feeling right now?
            </p>
            <div style={{ display: "flex", gap: SP.xl, flexWrap: "wrap", justifyContent: "center" }}>
              {currentMoods.map(m => {
                const sel = mood?.label === m.label;
                return (
                  <button
                    key={m.label}
                    className="vb-mood-tile"
                    onClick={() => setMood(m)}
                    aria-pressed={sel}
                    aria-label={m.label}
                    style={{
                      display: "flex", flexDirection: "column", alignItems: "center", gap: SP.sm,
                      background: "transparent", border: "none", cursor: "pointer", padding: 0,
                    }}>
                    <div className="vb-mood-head" style={{
                      width: 54, height: 54, borderRadius: "50%",
                      display: "flex", alignItems: "center", justifyContent: "center",
                      background: sel ? `radial-gradient(circle, ${accent}3a, transparent 70%)` : "#181209",
                      border: sel ? `1.5px solid ${accent}` : "1px solid #2e2517",
                      boxShadow: sel ? `0 0 20px ${accent}55` : "none",
                      transition: "all 0.2s", fontSize: 26,
                    }} aria-hidden="true">{m.emoji}</div>
                    <span style={{
                      fontSize: 11.5, color: sel ? accentLight : "#a89777", fontWeight: 600,
                      fontFamily: fontBody, letterSpacing: 0.3, textTransform: "uppercase",
                    }}>{m.label}</span>
                  </button>
                );
              })}
            </div>
            <button className="vb-burn-btn" style={{ ...s.burnBtn(!!mood), animation: mood ? undefined : "none" }} onClick={() => mood && setPhase("breathing")} disabled={!mood}>
              Continue →
            </button>
          </div>
        )}

        {phase === "breathing" && <BreathingExercise onDone={handleBreathingDone} accent={accent} />}

        {phase === "write" && (
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: SP.lg, width: "100%" }}>
            <span style={{
              background: "transparent", border: `1px solid ${accent}66`,
              color: accentLight, borderRadius: 20, padding: "5px 16px", fontSize: 13, fontFamily: fontBody,
            }}>
              {mood.emoji} {mood.label}
            </span>
            <p style={{ color: "#a89777", fontSize: 15, fontStyle: "italic", textAlign: "center", maxWidth: 400, lineHeight: 1.5, letterSpacing: 0.1, fontFamily: fontDisplay, margin: 0 }}>
              {dailyPrompt}
            </p>

            {!isGratitude && (
              <div style={{ display: "flex", alignItems: "center", gap: SP.md }}>
                {timerOn && (
                  <span
                    role="timer"
                    aria-label={`Time remaining ${formatTime(timeLeft)}`}
                    style={{ color: accentLight, fontSize: 20, fontWeight: 500, fontFamily: fontMono, letterSpacing: 1 }}
                  >
                    {formatTime(timeLeft)}
                  </span>
                )}
                <button
                  className="vb-ghost-btn"
                  style={{ background: "transparent", border: "1px solid #332619", color: "#a89777", borderRadius: 8, padding: "0.4rem 1rem", fontSize: 12.5, cursor: "pointer", fontFamily: fontBody }}
                  onClick={() => { setTimerOn(t => !t); setTimeLeft(300); }}>
                  {timerOn ? "Stop timer" : "5 min timer"}
                </button>
              </div>
            )}

            <div className="vb-note" style={{
              "--vb-rot": "-0.6deg",
              width: "100%", maxWidth: 520,
              filter: "drop-shadow(0 20px 34px rgba(0,0,0,0.5))",
            }}>
              <div style={{
                clipPath: NOTE_CLIP,
                background: `radial-gradient(circle, rgba(43,35,24,0.05) 0.5px, transparent 1px) 0 0/2.5px 2.5px, linear-gradient(175deg, ${paper}, ${paperDark})`,
                padding: `${SP.xl}px ${SP.lg}px`,
                borderLeft: `3px dashed ${secondary}55`,
              }}>
                <textarea
                  className="vb-textarea"
                  value={text}
                  onChange={e => setText(e.target.value)}
                  placeholder={isGratitude ? "What are you grateful for today..." : "Pour it all out... this is your safe space."}
                  aria-label={isGratitude ? "Write what you're grateful for" : "Write what's on your mind"}
                  rows={7}
                  style={{
                    width: "100%", background: "transparent", border: "none", outline: "none",
                    resize: "none", color: ink, fontSize: 16.5, lineHeight: 1.85,
                    fontFamily: fontDisplay, display: "block",
                  }}
                />
                <p style={{ color: "#9c8b68", fontSize: 12, textAlign: "right", margin: `${SP.xs}px 0 0`, fontFamily: fontMono }}>
                  {text.length} characters
                </p>
              </div>
            </div>

            <button className="vb-burn-btn" style={s.burnBtn(!!text.trim())} onClick={() => handleBurn()} disabled={!text.trim()}>
              {isGratitude ? "Release with gratitude ✦" : "Burn it all 🔥"}
            </button>
          </div>
        )}

        {(phase === "burning" || phase === "done") && (
          <div style={{ width: "100%", maxWidth: 520, display: "flex", flexDirection: "column", alignItems: "center" }}>
            {phase === "burning" && (isGratitude ? <GratitudeCanvas canvasRef={canvasRef} /> : <FireCanvas canvasRef={canvasRef} />)}
            {/* Keep the canvas mounted off-screen during "done" so canvasRef stays valid without showing an empty box */}
            {phase === "done" && <canvas ref={canvasRef} width={520} height={220} style={{ display: "none" }} />}

            <div style={{
              width: "100%", boxSizing: "border-box",
              marginTop: phase === "burning" ? -6 : 0,
              borderRadius: phase === "burning" ? "0 0 16px 16px" : 18,
              background: "linear-gradient(180deg, #1a130c, #100c07)",
              border: `1px solid ${isGratitude ? "#2c3620" : "#3a2416"}`,
              borderTop: phase === "burning" ? "none" : `1px solid ${isGratitude ? "#2c3620" : "#3a2416"}`,
              boxShadow: "inset 0 6px 18px rgba(0,0,0,0.5)",
              backgroundImage:
                "radial-gradient(circle at 12% 30%, rgba(255,255,255,0.035) 1.5px, transparent 1.5px)," +
                "radial-gradient(circle at 34% 65%, rgba(255,255,255,0.03) 1px, transparent 1px)," +
                "radial-gradient(circle at 58% 25%, rgba(255,255,255,0.03) 1.5px, transparent 1.5px)," +
                "radial-gradient(circle at 76% 55%, rgba(255,255,255,0.025) 1px, transparent 1px)," +
                "radial-gradient(circle at 90% 35%, rgba(255,255,255,0.03) 1.5px, transparent 1.5px)",
              display: "flex", flexDirection: "column", alignItems: "center", gap: SP.md,
              padding: `${SP.xl}px ${SP.lg}px ${SP.xxl}px`,
            }}>
              {phase === "burning" && (
                <p style={{ color: accentLight, fontSize: 15, fontFamily: fontDisplay, fontStyle: "italic", margin: 0 }}>
                  {isGratitude ? "Rising up..." : "Burning away..."}
                </p>
              )}

              {phase === "done" && (
                <>
                  <p style={{ color: "#c9bb9c", fontSize: 18, textAlign: "center", fontFamily: fontDisplay, margin: 0 }}>
                    {isGratitude ? "Your gratitude is out in the world." : "It's gone. You released it."}
                  </p>
                  <p style={{ color: accentLight, fontSize: 17, textAlign: "center", maxWidth: 380, lineHeight: 1.7, fontFamily: fontDisplay, fontStyle: "italic", margin: 0 }}>
                    {affirmation}
                  </p>
                  <p style={{ color: "#8a7a5c", fontSize: 12.5, fontFamily: fontMono, margin: 0 }}>
                    {isGratitude ? `Gratitude entries: ${stats.gratitudeCount}` : `Vents burned: ${stats.burnCount}`}
                  </p>
                  <button className="vb-ghost-btn" style={{
                    background: "transparent", border: "1px solid #332619",
                    color: "#a89777", borderRadius: 8, padding: "0.55rem 1.6rem",
                    fontSize: 13.5, cursor: "pointer", fontFamily: fontBody, marginTop: SP.xs,
                  }} onClick={handleReset}>Write again</button>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

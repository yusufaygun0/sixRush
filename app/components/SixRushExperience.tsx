"use client";

import clsx from "clsx";
import {
  BarChart3,
  Dice5,
  Loader2,
  RotateCcw,
  Trophy
} from "lucide-react";
import {
  type CSSProperties,
  type RefObject,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState
} from "react";
import { Dice } from "@/app/components/Dice";
import { HeroProbabilityDashboard } from "@/app/components/HeroProbabilityDashboard";
import {
  DICE_COUNT,
  EXPECTED_AVERAGE,
  formatPercentage,
  RARITY_MESSAGES,
  type Rarity
} from "@/lib/game";
import { validateNickname } from "@/lib/nickname";
import { ROLL_SUBMISSION_COOLDOWN_MS } from "@/lib/rate-limit";
import type { PublicScore } from "@/types/database";

type LeaderboardPeriod = "today" | "all_time";

type LeaderboardResponse = {
  scores?: PublicScore[];
  error?: string;
};

type RollResponse = {
  score?: PublicScore;
  diceResults?: number[];
  resultMessage?: string;
  error?: string;
};

const LAST_NICKNAME_KEY = "sixrush:last-nickname";
const PLACEHOLDER_DICE = Array.from(
  { length: DICE_COUNT },
  (_, index) => (index % 6) + 1
);
const ROLLING_STATUSES = ["Rolling...", "Counting sixes..."];
const CELEBRATION_RARITIES = new Set<Rarity>([
  "Rare",
  "Epic",
  "Legendary",
  "Mythic"
]);

const RARITY_BADGE_CLASSES: Record<Rarity, string> = {
  Normal: "border-slate-500/30 bg-slate-500/10 text-slate-200",
  Lucky: "border-sky-400/40 bg-sky-400/10 text-sky-100",
  Rare: "border-indigo-400/45 bg-indigo-400/10 text-indigo-100",
  Epic: "border-violet-400/45 bg-violet-400/10 text-violet-100",
  Legendary: "border-amber-400/50 bg-amber-400/10 text-amber-100",
  Mythic: "border-emerald-400/50 bg-emerald-400/10 text-emerald-100"
};

export function SixRushExperience() {
  const [nickname, setNickname] = useState("");
  const [diceResults, setDiceResults] = useState<number[]>([]);
  const [lastScore, setLastScore] = useState<PublicScore | null>(null);
  const [resultMessage, setResultMessage] = useState<string | null>(null);
  const [isRolling, setIsRolling] = useState(false);
  const [rollingStatusIndex, setRollingStatusIndex] = useState(0);
  const [rollingFrame, setRollingFrame] = useState(0);
  const [rollError, setRollError] = useState<string | null>(null);
  const [leaderboardPeriod, setLeaderboardPeriod] =
    useState<LeaderboardPeriod>("today");
  const [leaderboardScores, setLeaderboardScores] = useState<PublicScore[]>([]);
  const [leaderboardLoading, setLeaderboardLoading] = useState(true);
  const [leaderboardError, setLeaderboardError] = useState<string | null>(null);
  const [rollCooldownUntil, setRollCooldownUntil] = useState(0);
  const [rollCooldownSeconds, setRollCooldownSeconds] = useState(0);

  const gameRef = useRef<HTMLElement>(null);
  const leaderboardRef = useRef<HTMLElement>(null);
  const leaderboardRequestId = useRef(0);

  const clientValidation = useMemo(
    () => validateNickname(nickname),
    [nickname]
  );

  const isOnRollCooldown = rollCooldownSeconds > 0;
  const canRoll = clientValidation.ok && !isRolling && !isOnRollCooldown;

  const loadLeaderboard = useCallback(async (period: LeaderboardPeriod) => {
    const requestId = leaderboardRequestId.current + 1;
    leaderboardRequestId.current = requestId;

    await Promise.resolve();

    if (requestId !== leaderboardRequestId.current) return;

    setLeaderboardLoading(true);
    setLeaderboardError(null);

    try {
      const response = await fetch(`/api/leaderboard?period=${period}`, {
        cache: "no-store"
      });
      const payload = (await response.json()) as LeaderboardResponse;

      if (!response.ok) {
        throw new Error(
          payload.error ?? "The leaderboard could not load right now."
        );
      }

      if (requestId === leaderboardRequestId.current) {
        setLeaderboardScores(payload.scores ?? []);
      }
    } catch (error) {
      if (requestId === leaderboardRequestId.current) {
        setLeaderboardScores([]);
        setLeaderboardError(
          error instanceof Error
            ? error.message
            : "The leaderboard could not load right now."
        );
      }
    } finally {
      if (requestId === leaderboardRequestId.current) {
        setLeaderboardLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const storedNickname = window.localStorage.getItem(LAST_NICKNAME_KEY);

    if (storedNickname) {
      const validation = validateNickname(storedNickname);

      if (validation.ok) {
        window.queueMicrotask(() => setNickname(validation.nickname));
      }
    }
  }, []);

  useEffect(() => {
    if (rollCooldownUntil <= 0) {
      setRollCooldownSeconds(0);
      return;
    }

    const updateCooldown = () => {
      const remaining = Math.max(
        0,
        Math.ceil((rollCooldownUntil - Date.now()) / 1000)
      );
      setRollCooldownSeconds(remaining);
    };

    updateCooldown();
    const interval = window.setInterval(updateCooldown, 250);

    return () => window.clearInterval(interval);
  }, [rollCooldownUntil]);

  useEffect(() => {
    void loadLeaderboard(leaderboardPeriod);
  }, [leaderboardPeriod, loadLeaderboard]);

  useEffect(() => {
    if (!isRolling) {
      setRollingStatusIndex(0);
      return;
    }

    const interval = window.setInterval(() => {
      setRollingStatusIndex((current) => (current + 1) % ROLLING_STATUSES.length);
    }, 500);

    return () => window.clearInterval(interval);
  }, [isRolling]);

  useEffect(() => {
    if (!isRolling) {
      setRollingFrame(0);
      return;
    }

    const interval = window.setInterval(() => {
      setRollingFrame((current) => current + 1);
    }, 80);

    return () => window.clearInterval(interval);
  }, [isRolling]);

  async function handleRoll() {
    const validation = validateNickname(nickname);

    if (!validation.ok) {
      setRollError(validation.message);
      return;
    }

    setRollError(null);
    setIsRolling(true);

    try {
      const minimumAnimation = new Promise((resolve) =>
        window.setTimeout(resolve, 1000)
      );
      const rollRequest = fetch("/api/roll", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ nickname: validation.nickname })
      });

      const [response] = await Promise.all([rollRequest, minimumAnimation]);
      const payload = (await response.json()) as RollResponse;

      if (!response.ok) {
        throw new Error(payload.error ?? "The roll failed. Try again.");
      }

      if (!payload.score || !Array.isArray(payload.diceResults)) {
        throw new Error("The dice came back in a strange shape. Try again.");
      }

      setNickname(validation.nickname);
      window.localStorage.setItem(LAST_NICKNAME_KEY, validation.nickname);
      setDiceResults(payload.diceResults);
      setLastScore(payload.score);
      setResultMessage(
        payload.resultMessage ?? RARITY_MESSAGES[payload.score.rarity]
      );
      setRollCooldownUntil(Date.now() + ROLL_SUBMISSION_COOLDOWN_MS);
      await loadLeaderboard(leaderboardPeriod);
    } catch (error) {
      setRollError(
        error instanceof Error ? error.message : "The roll failed. Try again."
      );
    } finally {
      setIsRolling(false);
    }
  }

  function scrollTo(ref: RefObject<HTMLElement | null>) {
    ref.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <main className="min-h-screen overflow-x-clip">
      <RarityBanner />
      <Hero onRollNow={() => scrollTo(gameRef)} />

      <GameSection
        refObject={gameRef}
        nickname={nickname}
        setNickname={setNickname}
        validationMessage={!clientValidation.ok ? clientValidation.message : null}
        isRolling={isRolling}
        canRoll={canRoll}
        rollCooldownSeconds={isOnRollCooldown ? rollCooldownSeconds : 0}
        rollingStatus={ROLLING_STATUSES[rollingStatusIndex]}
        rollingFrame={rollingFrame}
        rollError={rollError}
        diceResults={diceResults}
        score={lastScore}
        resultMessage={
          lastScore ? resultMessage ?? RARITY_MESSAGES[lastScore.rarity] : null
        }
        onRoll={handleRoll}
        onViewLeaderboard={() => scrollTo(leaderboardRef)}
      />

      <LeaderboardSection
        refObject={leaderboardRef}
        period={leaderboardPeriod}
        onPeriodChange={setLeaderboardPeriod}
        scores={leaderboardScores}
        loading={leaderboardLoading}
        error={leaderboardError}
      />

      <ProbabilitySection />
      <Footer />
    </main>
  );
}

function RarityBanner() {
  return (
    <section className="rarity-banner-section" aria-label="Legendary rarity announcement">
      <div className="page-shell">
        <div className="rarity-banner">
          <p className="rarity-banner-eyebrow">Legendary rarity</p>
          <h2 className="rarity-banner-title">🌌 Possible. But Beyond Reach.</h2>
          <div className="rarity-banner-copy">
            <p>Rolling 100 sixes is not impossible.</p>
            <p className="rarity-banner-copy-accent">Mathematics allows it.</p>
            <p>
              But the odds are so unimaginably small that even if you kept rolling
              longer than the age of the universe, you still would not expect to see
              it happen.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

function Hero({ onRollNow }: { onRollNow: () => void }) {
  return (
    <section className="px-4 pb-8 pt-8 sm:px-6 sm:pb-12 sm:pt-10 lg:px-8">
      <div className="page-shell grid gap-8 lg:grid-cols-[minmax(0,0.92fr)_minmax(280px,1fr)] lg:items-center">
        <div>
          <p className="mb-3 inline-flex rounded-full border border-white/10 bg-white/5 px-3 py-1 text-sm font-medium text-slate-300">
            Free browser game
          </p>
          <h1 className="text-5xl font-black leading-tight text-white sm:text-6xl">
            SixRush
          </h1>
          <p className="mt-4 max-w-2xl text-lg leading-8 text-slate-300">
            Roll 100 dice. Count your sixes. Climb the leaderboard.
          </p>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              onClick={onRollNow}
              className="primary-button inline-flex min-h-12 items-center justify-center gap-3 rounded-lg px-5 py-3 text-base font-bold text-white"
            >
              <Dice5 className="h-5 w-5" aria-hidden="true" />
              Roll 100 Dice
            </button>
          </div>
          <div className="mt-6 grid max-w-2xl gap-3 sm:grid-cols-3">
            <HeroStat label="100 Dice" value="One roll" />
            <HeroStat label="Average" value="16.67 Sixes" />
            <HeroStat label="30+" value="Sixes Is Rare" />
          </div>
        </div>

        <HeroProbabilityDashboard />
      </div>
    </section>
  );
}

function HeroStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-white/10 bg-white/[0.04] px-4 py-3">
      <p className="text-xs font-bold uppercase text-slate-500">{label}</p>
      <p className="mt-1 text-sm font-bold text-slate-100 sm:text-base">{value}</p>
    </div>
  );
}

type GameSectionProps = {
  refObject: RefObject<HTMLElement | null>;
  nickname: string;
  setNickname: (value: string) => void;
  validationMessage: string | null;
  isRolling: boolean;
  canRoll: boolean;
  rollCooldownSeconds: number;
  rollingStatus: string;
  rollingFrame: number;
  rollError: string | null;
  diceResults: number[];
  score: PublicScore | null;
  resultMessage: string | null;
  onRoll: () => void;
  onViewLeaderboard: () => void;
};

function GameSection({
  refObject,
  nickname,
  setNickname,
  validationMessage,
  isRolling,
  canRoll,
  rollCooldownSeconds,
  rollingStatus,
  rollingFrame,
  rollError,
  diceResults,
  score,
  resultMessage,
  onRoll,
  onViewLeaderboard
}: GameSectionProps) {
  return (
    <section ref={refObject} id="game" className="px-4 py-8 sm:px-6 lg:px-8">
      <div className="page-shell game-layout">
        <div className="game-layout-controls space-y-5 lg:sticky lg:top-5 lg:self-start">
          <div className="surface-card rounded-lg p-5 sm:p-6">
            <div className="mb-5">
              <p className="text-sm font-bold uppercase text-slate-500">
                Game
              </p>
              <h2 className="mt-2 text-2xl font-black text-white">
                Roll 100 Dice
              </h2>
            </div>

            <label
              htmlFor="nickname"
              className="text-sm font-semibold text-slate-200"
            >
              Nickname
            </label>
            <input
              id="nickname"
              value={nickname}
              onChange={(event) => setNickname(event.target.value)}
              maxLength={32}
              placeholder="PlayerName"
              autoComplete="nickname"
              className="mt-2 w-full rounded-lg border border-white/10 bg-slate-950/70 px-4 py-3 text-base text-white outline-none transition placeholder:text-slate-600 focus:border-sky-300/70 focus:ring-4 focus:ring-sky-300/10"
            />
            {validationMessage && nickname.trim().length > 0 ? (
              <p className="mt-2 text-sm text-amber-200">{validationMessage}</p>
            ) : null}

            <button
              type="button"
              onClick={onRoll}
              disabled={!canRoll}
              className="primary-button mt-5 inline-flex min-h-14 w-full items-center justify-center gap-3 rounded-lg px-5 py-4 text-base font-bold text-white"
            >
              {isRolling ? (
                <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
              ) : (
                <Dice5 className="h-5 w-5" aria-hidden="true" />
              )}
              {isRolling
                ? "Rolling..."
                : rollCooldownSeconds > 0
                  ? `Wait ${rollCooldownSeconds}s`
                  : "Roll 100 Dice"}
            </button>

            {rollCooldownSeconds > 0 && !isRolling ? (
              <p className="mt-3 text-center text-sm text-slate-400">
                Cooldown active. Give the dice a moment before your next submission.
              </p>
            ) : null}

            {isRolling ? (
              <div className="mt-4 rounded-lg border border-white/10 bg-white/[0.04] px-4 py-3 text-center text-sm font-semibold text-slate-200">
                {rollingStatus}
              </div>
            ) : null}

            {rollError ? (
              <div
                role="alert"
                className="mt-4 rounded-lg border border-rose-300/30 bg-rose-400/10 px-4 py-3 text-sm text-rose-100"
              >
                {rollError}
              </div>
            ) : null}
          </div>

          {score ? (
            <ResultCard
              score={score}
              message={resultMessage ?? RARITY_MESSAGES[score.rarity]}
              onRollAgain={onRoll}
              onViewLeaderboard={onViewLeaderboard}
              canRoll={canRoll}
              rollCooldownSeconds={rollCooldownSeconds}
              isRolling={isRolling}
            />
          ) : (
            <div className="surface-card rounded-lg p-5">
              <p className="text-sm font-bold uppercase text-slate-500">
                Latest result
              </p>
              <p className="mt-2 text-sm leading-6 text-slate-300">
                Enter a nickname and roll. Your result will appear here.
              </p>
            </div>
          )}
        </div>

        <div className="dice-panel surface-card rounded-xl p-4 sm:p-5 lg:p-6">
          <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-sm font-bold uppercase tracking-wide text-slate-500">
                Dice
              </p>
              <h2 className="mt-1 text-2xl font-black text-white sm:text-3xl">
                100 Dice Grid
              </h2>
            </div>
            <p className="text-sm text-slate-400">Sixes glow emerald green.</p>
          </div>

          <div className="dice-panel-body">
            <div className="dice-panel-grid-wrap">
              <DiceGrid
                diceResults={diceResults}
                isRolling={isRolling}
                rollingFrame={rollingFrame}
              />
            </div>
            <DiceStatsPanel
              diceResults={diceResults}
              isRolling={isRolling}
            />
          </div>
        </div>
      </div>
    </section>
  );
}

function ResultCard({
  score,
  message,
  onRollAgain,
  onViewLeaderboard,
  canRoll,
  rollCooldownSeconds,
  isRolling
}: {
  score: PublicScore;
  message: string;
  onRollAgain: () => void;
  onViewLeaderboard: () => void;
  canRoll: boolean;
  rollCooldownSeconds: number;
  isRolling: boolean;
}) {
  const shouldCelebrate = CELEBRATION_RARITIES.has(score.rarity);

  return (
    <div
      className={clsx(
        "surface-card result-card relative overflow-hidden rounded-lg p-5",
        shouldCelebrate && "result-card-celebrate"
      )}
    >
      {shouldCelebrate ? <CelebrationBurst /> : null}
      <div className="relative">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <p className="text-sm font-bold uppercase text-slate-500">
              Latest result
            </p>
            <h3 className="mt-2 text-xl font-black leading-tight text-white sm:text-2xl">
              You rolled {score.six_count} sixes out of 100.
            </h3>
          </div>
          <RarityBadge rarity={score.rarity} size="large" />
        </div>
        <p className="mt-3 text-sm leading-6 text-slate-300">{message}</p>

        <div className="mt-5 grid grid-cols-2 gap-3">
          <ResultStat label="Sixes" value={`${score.six_count} / 100`} />
          <ResultStat label="Percentage" value={formatPercentage(score.percentage)} />
          <ResultStat label="Expected" value={EXPECTED_AVERAGE.toFixed(2)} />
          <ResultStat label="Rarity" value={score.rarity} />
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
          <button
            type="button"
            onClick={onRollAgain}
            disabled={!canRoll}
            className="primary-button inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 py-3 text-sm font-bold text-white"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            {isRolling
              ? "Rolling..."
              : rollCooldownSeconds > 0
                ? `Wait ${rollCooldownSeconds}s`
                : "Roll Again"}
          </button>
          <button
            type="button"
            onClick={onViewLeaderboard}
            className="secondary-button inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 py-3 text-sm font-bold text-white"
          >
            <Trophy className="h-4 w-4" aria-hidden="true" />
            View Leaderboard
          </button>
        </div>
      </div>
    </div>
  );
}

function CelebrationBurst() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {Array.from({ length: 10 }, (_, index) => (
        <span
          key={index}
          className="celebration-spark"
          style={
            {
              "--spark-x": `${12 + ((index * 17) % 76)}%`,
              "--spark-delay": `${index * 50}ms`
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}

function ResultStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-white/10 bg-white/[0.04] px-3 py-3">
      <p className="text-xs font-bold uppercase text-slate-500">{label}</p>
      <p className="mt-1 text-lg font-black text-white">{value}</p>
    </div>
  );
}

type LeaderboardSectionProps = {
  refObject: RefObject<HTMLElement | null>;
  period: LeaderboardPeriod;
  onPeriodChange: (period: LeaderboardPeriod) => void;
  scores: PublicScore[];
  loading: boolean;
  error: string | null;
};

function LeaderboardSection({
  refObject,
  period,
  onPeriodChange,
  scores,
  loading,
  error
}: LeaderboardSectionProps) {
  return (
    <section
      ref={refObject}
      id="leaderboard"
      className="px-4 py-10 sm:px-6 lg:px-8"
    >
      <div className="surface-card mx-auto max-w-7xl rounded-lg p-4 sm:p-6">
        <div className="mb-5 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="inline-flex rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-xs font-bold uppercase text-slate-300">
              Top 10
            </p>
            <h2 className="mt-3 text-3xl font-black text-white">
              Global Leaderboard
            </h2>
          </div>
          <div
            className="grid grid-cols-2 rounded-lg border border-white/10 bg-slate-950/50 p-1"
            role="tablist"
            aria-label="Leaderboard period"
          >
            <PeriodTab
              active={period === "today"}
              onClick={() => onPeriodChange("today")}
            >
              Today
            </PeriodTab>
            <PeriodTab
              active={period === "all_time"}
              onClick={() => onPeriodChange("all_time")}
            >
              All Time
            </PeriodTab>
          </div>
        </div>

        {loading ? (
          <div className="flex min-h-40 items-center justify-center rounded-lg border border-white/10 bg-white/[0.03] text-slate-300">
            <Loader2 className="mr-3 h-5 w-5 animate-spin" aria-hidden="true" />
            Loading leaderboard
          </div>
        ) : error ? (
          <LeaderboardSetupMessage message={error} />
        ) : scores.length === 0 ? (
          <div className="rounded-lg border border-white/10 bg-white/[0.03] px-5 py-10 text-center">
            <Trophy className="mx-auto h-8 w-8 text-slate-300" aria-hidden="true" />
            <h3 className="mt-4 text-xl font-black text-white">No scores yet</h3>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-400">
              Roll first and take the first spot.
            </p>
          </div>
        ) : (
          <LeaderboardRows scores={scores} />
        )}
      </div>
    </section>
  );
}

function LeaderboardSetupMessage({ message }: { message: string }) {
  const isSetupMessage =
    message.toLowerCase().includes("configured") ||
    message.toLowerCase().includes("not ready");

  return (
    <div className="rounded-lg border border-white/10 bg-white/[0.03] px-5 py-8 text-center">
      <Dice5 className="mx-auto h-8 w-8 text-slate-300" aria-hidden="true" />
      <h3 className="mt-3 text-lg font-black text-white">
        {isSetupMessage ? "Leaderboard setup is waiting" : "Leaderboard paused"}
      </h3>
      <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-slate-400">
        {isSetupMessage
          ? "Connect Supabase with the environment variables in the README, then scores will appear here."
          : message}
      </p>
    </div>
  );
}

function PeriodTab({
  active,
  onClick,
  children
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={clsx(
        "rounded-md px-4 py-2 text-sm font-bold transition",
        active
          ? "bg-white text-slate-950"
          : "text-slate-400 hover:bg-white/[0.05] hover:text-white"
      )}
    >
      {children}
    </button>
  );
}

function LeaderboardRows({ scores }: { scores: PublicScore[] }) {
  return (
    <div className="overflow-hidden rounded-lg border border-white/10">
      <div className="hidden grid-cols-[4rem_minmax(0,1.4fr)_7rem_8rem_minmax(0,11rem)] gap-3 border-b border-white/10 bg-white/[0.04] px-4 py-3 text-sm font-bold uppercase text-slate-500 lg:grid">
        <span>Rank</span>
        <span>Nickname</span>
        <span>Score</span>
        <span>Rarity</span>
        <span>Time</span>
      </div>

      <div className="divide-y divide-white/10">
        {scores.map((score, index) => (
          <div
            key={score.id}
            className={clsx(
              "grid gap-3 px-4 py-4 transition hover:bg-white/[0.05] lg:grid-cols-[4rem_minmax(0,1.4fr)_7rem_8rem_minmax(0,11rem)] lg:items-center",
              getRankRowClass(index)
            )}
          >
            <MobileLabeledValue label="Rank">
              <span className={clsx("font-black", index < 3 ? "text-white" : "text-slate-200")}>
                #{index + 1}
              </span>
            </MobileLabeledValue>
            <div className="min-w-0">
              <p className="truncate text-base font-bold text-white lg:text-base">
                {score.nickname}
              </p>
            </div>
            <MobileLabeledValue label="Score">
              <span className="font-black text-white">{score.six_count} / 100</span>
            </MobileLabeledValue>
            <MobileLabeledValue label="Rarity">
              <RarityBadge rarity={score.rarity} />
            </MobileLabeledValue>
            <MobileLabeledValue label="Time">
              <span className="truncate text-xs lg:text-sm">
                {formatDateTime(score.created_at)}
              </span>
            </MobileLabeledValue>
          </div>
        ))}
      </div>
    </div>
  );
}

function getRankRowClass(index: number) {
  if (index === 0) return "bg-amber-300/10";
  if (index === 1) return "bg-slate-300/10";
  if (index === 2) return "bg-orange-300/10";
  return "bg-slate-950/20";
}

function MobileLabeledValue({
  label,
  children
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-3 text-sm text-slate-300 lg:block">
      <span className="text-slate-500 lg:hidden">{label}</span>
      <span className="min-w-0 text-right lg:text-left">{children}</span>
    </div>
  );
}

function DiceStatsPanel({
  diceResults,
  isRolling
}: {
  diceResults: number[];
  isRolling: boolean;
}) {
  const hasResults = !isRolling && diceResults.length > 0;
  const currentSixes = hasResults
    ? diceResults.filter((value) => value === 6).length
    : null;

  return (
    <aside className="dice-panel-stats" aria-label="Dice roll statistics">
      <p className="dice-panel-stats-title">Roll stats</p>

      <dl className="dice-stat-list">
        <DiceStatRow label="Total dice" value={String(DICE_COUNT)} />
        <DiceStatRow label="Highlighted number" value="6" />
        <DiceStatRow label="Expected sixes" value={String(EXPECTED_AVERAGE)} />
        <DiceStatRow
          label="Current sixes"
          value={currentSixes !== null ? String(currentSixes) : "—"}
          emphasized={currentSixes !== null}
        />
      </dl>

      <div className="dice-legend">
        <p className="dice-legend-title">Legend</p>
        <div className="dice-legend-items">
          <div className="dice-legend-item">
            <Dice value={3} muted />
            <span>Normal roll</span>
          </div>
          <div className="dice-legend-item">
            <Dice value={6} highlighted />
            <span>Six rolled</span>
          </div>
        </div>
      </div>
    </aside>
  );
}

function DiceStatRow({
  label,
  value,
  emphasized = false
}: {
  label: string;
  value: string;
  emphasized?: boolean;
}) {
  return (
    <div className="dice-stat-row">
      <dt className="dice-stat-label">{label}</dt>
      <dd className={clsx("dice-stat-value", emphasized && "dice-stat-value--active")}>
        {value}
      </dd>
    </div>
  );
}

function DiceGrid({
  diceResults,
  isRolling,
  rollingFrame
}: {
  diceResults: number[];
  isRolling: boolean;
  rollingFrame: number;
}) {
  const isIdle = !isRolling && diceResults.length === 0;
  const diceToShow = isRolling
    ? PLACEHOLDER_DICE.map((_, index) => ((index + rollingFrame) % 6) + 1)
    : isIdle
      ? PLACEHOLDER_DICE
      : diceResults;

  return (
    <div className="dice-grid" aria-label="100 dice results">
      {diceToShow.map((value, index) => {
        const highlighted = !isRolling && !isIdle && value === 6;

        return (
          <Dice
            key={`${index}-${value}-${isRolling ? rollingFrame : "still"}`}
            value={value}
            index={index}
            rolling={isRolling}
            highlighted={highlighted}
            muted={!isRolling && !isIdle && !highlighted}
          />
        );
      })}
    </div>
  );
}

function RarityBadge({
  rarity,
  size = "normal"
}: {
  rarity: Rarity;
  size?: "normal" | "large";
}) {
  return (
    <span
      className={clsx(
        "inline-flex shrink-0 items-center justify-center rounded-md border font-black",
        RARITY_BADGE_CLASSES[rarity],
        size === "large" ? "px-3 py-2 text-sm" : "px-2.5 py-1 text-xs"
      )}
    >
      {rarity}
    </span>
  );
}

function ProbabilitySection() {
  return (
    <section className="px-4 py-10 sm:px-6 lg:px-8">
      <div className="surface-card mx-auto max-w-7xl rounded-lg p-5 sm:p-6">
        <div className="mb-6 max-w-3xl">
          <p className="text-sm font-bold uppercase text-slate-500">
            Probability
          </p>
          <h2 className="mt-2 text-3xl font-black text-white">
            How rare is your roll?
          </h2>
        </div>

        <div className="grid gap-3 md:grid-cols-3">
          <ProbabilityCard
            icon={<Dice5 className="h-5 w-5" aria-hidden="true" />}
            body="Each die has a 1/6 chance of landing on 6."
          />
          <ProbabilityCard
            icon={<BarChart3 className="h-5 w-5" aria-hidden="true" />}
            body="The expected average is 16.67 sixes."
          />
          <ProbabilityCard
            icon={<Trophy className="h-5 w-5" aria-hidden="true" />}
            body="30+ sixes is very rare."
          />
        </div>

        <div className="rarity-feature-card mt-4 rounded-lg border border-white/10 bg-slate-950/45 p-5 sm:p-6">
          <h3 className="text-2xl font-black leading-tight text-white sm:text-3xl">
            🎲 Nearly Impossible Outcome
          </h3>

          <div className="mt-4 max-w-3xl space-y-4 text-base leading-7 text-slate-300 sm:text-[1.05rem] sm:leading-8">
            <p>
              There is no known record of any player in{" "}
              <span className="rarity-keyword">human history</span> ever
              witnessing this result.
            </p>
            <p>
              Even if every person on Earth rolled{" "}
              <span className="rarity-keyword">100 dice</span> every second for
              the entire lifetime of the universe, the chance of all 100 dice
              landing on 6 would still remain{" "}
              <span className="rarity-keyword">astronomically small</span>.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

function ProbabilityCard({
  icon,
  body
}: {
  icon: React.ReactNode;
  body: string;
}) {
  return (
    <div className="rounded-lg border border-white/10 bg-white/[0.04] p-4">
      <div className="mb-3 inline-flex h-9 w-9 items-center justify-center rounded-md border border-white/10 bg-white/[0.05] text-slate-200">
        {icon}
      </div>
      <p className="text-sm leading-6 text-slate-300">{body}</p>
    </div>
  );
}

function Footer() {
  return (
    <footer className="border-t border-white/10 px-4 py-8 text-center text-sm text-slate-500 sm:px-6 lg:px-8">
      SixRush is a probability-based luck game. No real money, no gambling, just
      chaos and statistics.
    </footer>
  );
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short"
  }).format(new Date(value));
}

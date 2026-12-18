import { buildMatchTimeline } from "./match_engine.js";

export class MatchBroadcastController {
  constructor(hooks) {
    this.hooks = hooks;
    this.timer = null;
    this.goalTimer = null;
    this.timeline = [];
    this.idx = 0;
    this.speed = 2;
    this.paused = false;
    this.waitingHalfTime = false;
    this.htStopMin = 45;
    this.ftStopMin = 90;
    this.meta = null;
    this.stats = {
      possessionHome: 50,
      possessionAway: 50,
      shotsHome: 0,
      shotsAway: 0,
      onTargetHome: 0,
      onTargetAway: 0,
      xgHome: 0,
      xgAway: 0,
      goalsHome: 0,
      goalsAway: 0,
    };
  }

  start(matchData) {
    this.stopTimers();
    this.meta = matchData || {};
    const built = buildMatchTimeline(this.meta);
    this.timeline = built.timeline;
    this.htStopMin = built.htStopMin;
    this.ftStopMin = built.ftStopMin;
    this.idx = 0;
    this.paused = false;
    this.waitingHalfTime = false;

    const possH = Number(this.meta?.stats?.possession_home ?? 50);
    this.stats = {
      possessionHome: possH,
      possessionAway: 100 - possH,
      shotsHome: 0,
      shotsAway: 0,
      onTargetHome: 0,
      onTargetAway: 0,
      xgHome: 0,
      xgAway: 0,
      goalsHome: 0,
      goalsAway: 0,
    };

    this.hooks.onOpen?.({
      meta: this.meta,
      htAdd: built.htAdd,
      ftAdd: built.ftAdd,
      stats: this.stats,
      speed: this.speed,
    });
    this.schedule();
  }

  setSpeed(speed) {
    this.speed = [1, 2, 5].includes(speed) ? speed : 2;
    this.hooks.onSpeedChange?.(this.speed);
    if (!this.paused && !this.waitingHalfTime) this.schedule();
  }

  togglePause() {
    if (this.waitingHalfTime) return;
    this.paused = !this.paused;
    this.hooks.onPauseChange?.(this.paused);
    if (this.paused) this.stopTimers();
    else this.schedule();
  }

  resumeSecondHalf(tacticChoice) {
    this.waitingHalfTime = false;
    this.paused = false;
    this.hooks.onHalfTimeResume?.(tacticChoice);
    this.schedule();
  }

  finishNow() {
    this.stopTimers();
    this.waitingHalfTime = false;
    while (this.idx < this.timeline.length) {
      this.step(true);
    }
    this.hooks.onFinish?.(this.meta, this.stats);
  }

  close() {
    this.stopTimers();
    this.paused = false;
    this.waitingHalfTime = false;
    this.hooks.onClose?.();
  }

  stopTimers() {
    clearInterval(this.timer);
    clearTimeout(this.goalTimer);
    this.timer = null;
    this.goalTimer = null;
  }

  schedule() {
    clearInterval(this.timer);
    const delayMs = { 1: 420, 2: 210, 5: 75 }[this.speed] || 210;
    this.timer = setInterval(() => this.step(false), delayMs);
  }

  step(fastForward) {
    if (this.paused || this.waitingHalfTime) return;
    if (this.idx >= this.timeline.length) {
      this.stopTimers();
      this.hooks.onFinish?.(this.meta, this.stats);
      return;
    }

    const item = this.timeline[this.idx++];
    const s = this.stats;

    if (item.hs != null) s.goalsHome = item.hs;
    if (item.as != null) s.goalsAway = item.as;
    if (item.xg) {
      if (item.side === "away") s.xgAway += item.xg;
      else s.xgHome += item.xg;
    }
    if (item.shot) {
      if (item.side === "away") {
        s.shotsAway += 1;
        s.onTargetAway += item.on || 0;
      } else {
        s.shotsHome += 1;
        s.onTargetHome += item.on || 0;
      }
    }

    const progress = Math.min(100, Math.round((this.idx / Math.max(1, this.timeline.length)) * 100));
    this.hooks.onTick?.({ item, stats: s, progress });

    if (item.type === "GOAL" && !fastForward) {
      this.hooks.onGoalFlash?.(true);
      clearTimeout(this.goalTimer);
      this.goalTimer = setTimeout(() => this.hooks.onGoalFlash?.(false), 1600);
    }

    if (!fastForward && item.m === this.htStopMin && this.idx < this.timeline.length) {
      this.waitingHalfTime = true;
      this.stopTimers();
      this.hooks.onHalfTime?.();
    }
  }
}

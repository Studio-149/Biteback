/** One visible move at a time; a late frame never causes a catch-up burst. */
export function nextMoveAt(started: number, interval: number): number {
  return started + interval;
}

/** An optional frame must have room before the next mandatory movement frame. */
export function canDrawOptional(now: number, moveAt: number, renderBudget: number): boolean {
  return moveAt - now > renderBudget;
}

export function estimateBudget(old: number, sample: number): number {
  return Math.min(290, Math.max(75, Math.round(Math.max(old * .90, sample + 35))));
}

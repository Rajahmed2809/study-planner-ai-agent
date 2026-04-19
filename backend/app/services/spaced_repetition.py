"""SM-2 spaced repetition algorithm.

Given a quality rating q in 0..5, update (interval, ease_factor, repetitions)
and return the next review date.
"""
from __future__ import annotations

from dataclasses import dataclass
from datetime import date, timedelta


@dataclass
class SM2State:
    interval_days: int = 0
    ease_factor: float = 2.5
    repetitions: int = 0

    def as_dict(self) -> dict:
        return {
            "interval_days": self.interval_days,
            "ease_factor": self.ease_factor,
            "repetitions": self.repetitions,
        }


def sm2_update(state: SM2State, quality: int, today: date | None = None) -> tuple[SM2State, date]:
    quality = max(0, min(5, quality))
    today = today or date.today()

    if quality < 3:
        state.repetitions = 0
        state.interval_days = 1
    else:
        if state.repetitions == 0:
            state.interval_days = 1
        elif state.repetitions == 1:
            state.interval_days = 6
        else:
            state.interval_days = max(1, round(state.interval_days * state.ease_factor))
        state.repetitions += 1

    ef = state.ease_factor + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02))
    state.ease_factor = max(1.3, ef)
    return state, today + timedelta(days=state.interval_days)


DEFAULT_SPACED_INTERVALS = [1, 3, 7, 14, 30]

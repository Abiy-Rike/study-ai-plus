/**
 * SuperMemo SM-2 Spaced Repetition Algorithm Implementation
 * Tailored for flashcard scheduling and adaptive learning
 */

export interface SM2Input {
  rating: 1 | 2 | 3 | 4; // 1: Again, 2: Hard, 3: Good, 4: Easy
  repetitionCount?: number;
  easeFactor?: number;
  intervalDays?: number;
}

export interface SM2Output {
  repetitionCount: number;
  easeFactor: number;
  intervalDays: number;
  nextReviewAt: string; // ISO string
}

export function calculateSM2({
  rating,
  repetitionCount = 0,
  easeFactor = 2.5,
  intervalDays = 0,
}: SM2Input): SM2Output {
  let newRepetitions = repetitionCount;
  let newInterval = intervalDays;
  let newEase = easeFactor;

  // Rating 1 = fail / again
  if (rating === 1) {
    newRepetitions = 0;
    newInterval = 1; // Review tomorrow
    newEase = Math.max(1.3, easeFactor - 0.2);
  } else {
    // Correct responses (Hard = 2, Good = 3, Easy = 4)
    if (newRepetitions === 0) {
      newInterval = 1;
    } else if (newRepetitions === 1) {
      newInterval = rating === 2 ? 3 : 6;
    } else {
      const modifier = rating === 2 ? 1.2 : rating === 4 ? 1.3 : 1.0;
      newInterval = Math.round(newInterval * newEase * modifier);
    }

    newRepetitions += 1;

    // Adjust ease factor based on performance
    // Standard SM-2 formula: EF' = EF + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02))
    // Mapping rating 2..4 to q in [3..5]:
    const q = rating === 2 ? 3 : rating === 3 ? 4 : 5;
    newEase = newEase + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02));
    if (newEase < 1.3) newEase = 1.3;
    if (newEase > 3.0) newEase = 3.0;
  }

  const nextReviewDate = new Date();
  nextReviewDate.setDate(nextReviewDate.getDate() + newInterval);
  // Normalize to start of review hour
  nextReviewDate.setMinutes(0, 0, 0);

  return {
    repetitionCount: newRepetitions,
    easeFactor: parseFloat(newEase.toFixed(2)),
    intervalDays: newInterval,
    nextReviewAt: nextReviewDate.toISOString(),
  };
}

export function isCardDue(card: { nextReviewAt?: string }, now: string) {
  return !card.nextReviewAt || card.nextReviewAt <= now;
}

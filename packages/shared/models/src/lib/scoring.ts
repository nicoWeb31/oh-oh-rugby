import { Match, MatchOutcome, Prediction } from './rugby.models';

export interface ScoreBreakdown {
  /** 3 for a correct win, 4 for a correct draw, 0 otherwise. */
  outcomePoints: number;
  /** +1 per bonus correctly predicted, only when the outcome is correct. */
  bonusPoints: number;
}

// Points earned by one prediction. Shared by the API (source of truth for the
// ranking and stats) and the frontend (immediate display) so the two can't
// drift apart.
export function scoreBreakdown(
  prediction: Prediction,
  match: Match,
): ScoreBreakdown {
  if (!match.result || prediction.outcome !== match.result.outcome) {
    return { outcomePoints: 0, bonusPoints: 0 };
  }

  return {
    outcomePoints: match.result.outcome === MatchOutcome.DRAW ? 4 : 3,
    bonusPoints:
      Number(
        prediction.offensiveBonusPredicted ===
          match.result.offensiveBonusAwarded,
      ) +
      Number(
        prediction.defensiveBonusPredicted ===
          match.result.defensiveBonusAwarded,
      ),
  };
}

export function scorePrediction(prediction: Prediction, match: Match): number {
  const { outcomePoints, bonusPoints } = scoreBreakdown(prediction, match);
  return outcomePoints + bonusPoints;
}

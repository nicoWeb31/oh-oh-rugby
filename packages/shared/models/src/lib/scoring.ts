import { Match, MatchOutcome, Prediction } from './rugby.models';

// Points earned by one prediction. Shared by the API (source of truth for the
// ranking) and the frontend (immediate display) so the two can't drift apart.
export function scorePrediction(prediction: Prediction, match: Match): number {
  if (!match.result || prediction.outcome !== match.result.outcome) return 0;

  const outcomePoints = match.result.outcome === MatchOutcome.DRAW ? 4 : 3;
  return (
    outcomePoints +
    Number(
      prediction.offensiveBonusPredicted === match.result.offensiveBonusAwarded,
    ) +
    Number(
      prediction.defensiveBonusPredicted === match.result.defensiveBonusAwarded,
    )
  );
}

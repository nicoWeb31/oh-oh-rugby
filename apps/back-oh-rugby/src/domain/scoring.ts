import {
  Matchday,
  Player,
  Prediction,
  RankingEntry,
  scorePrediction,
} from '@org/models';

export function buildRanking(
  players: Player[],
  matchdaysToScore: Matchday[],
  predictionsByPlayer: Map<string, Prediction[]>,
): RankingEntry[] {
  return players
    .map((player) => {
      const predictions = predictionsByPlayer.get(player.id) ?? [];
      const points = matchdaysToScore.reduce((total, matchday) => {
        return (
          total +
          matchday.matches.reduce((matchdayTotal, match) => {
            const prediction = predictions.find(
              (candidate) => candidate.matchId === match.id,
            );
            return (
              matchdayTotal +
              (prediction ? scorePrediction(prediction, match) : 0)
            );
          }, 0)
        );
      }, 0);

      return {
        playerId: player.id,
        displayName: player.displayName,
        points,
        rank: 0,
      };
    })
    .sort((first, second) => second.points - first.points)
    .map((entry, index) => ({ ...entry, rank: index + 1 }));
}

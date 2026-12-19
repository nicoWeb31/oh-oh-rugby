import {
  Matchday,
  MatchOutcome,
  Player,
  PlayerStats,
  Prediction,
  scoreBreakdown,
} from '@org/models';

export function buildPlayerStats(
  players: Player[],
  matchdays: Matchday[],
  predictionsByPlayer: Map<string, Prediction[]>,
): PlayerStats[] {
  const playedMatchdays = matchdays.filter((matchday) =>
    matchday.matches.some((match) => match.result),
  );

  const stats = players.map((player) => {
    const predictions = new Map(
      (predictionsByPlayer.get(player.id) ?? []).map((prediction) => [
        prediction.matchId,
        prediction,
      ]),
    );
    const entry: PlayerStats = {
      playerId: player.id,
      displayName: player.displayName,
      predictedMatches: 0,
      correctOutcomes: 0,
      correctDraws: 0,
      bonusPoints: 0,
      matchdayWins: 0,
      bestMatchday: null,
    };
    const pointsByMatchday = playedMatchdays.map((matchday) => {
      let matchdayPoints = 0;
      let predictedInMatchday = 0;
      for (const match of matchday.matches) {
        const prediction = predictions.get(match.id);
        if (!match.result || !prediction) continue;

        const { outcomePoints, bonusPoints } = scoreBreakdown(
          prediction,
          match,
        );
        predictedInMatchday += 1;
        if (outcomePoints > 0) {
          entry.correctOutcomes += 1;
          if (prediction.outcome === MatchOutcome.DRAW) entry.correctDraws += 1;
        }
        entry.bonusPoints += bonusPoints;
        matchdayPoints += outcomePoints + bonusPoints;
      }
      entry.predictedMatches += predictedInMatchday;
      if (
        predictedInMatchday > 0 &&
        matchdayPoints > (entry.bestMatchday?.points ?? -1)
      ) {
        entry.bestMatchday = { label: matchday.label, points: matchdayPoints };
      }
      return matchdayPoints;
    });
    return { entry, pointsByMatchday };
  });

  // A matchday is won by every player sharing its top score, if anyone scored.
  playedMatchdays.forEach((_matchday, index) => {
    const best = Math.max(
      0,
      ...stats.map(({ pointsByMatchday }) => pointsByMatchday[index]),
    );
    if (best === 0) return;
    for (const { entry, pointsByMatchday } of stats) {
      if (pointsByMatchday[index] === best) entry.matchdayWins += 1;
    }
  });

  return stats.map(({ entry }) => entry);
}

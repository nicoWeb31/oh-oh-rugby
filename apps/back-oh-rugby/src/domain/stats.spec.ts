import { describe, expect, it } from 'vitest';
import {
  Match,
  Matchday,
  MatchOutcome,
  MatchResult,
  Player,
  Prediction,
} from '@org/models';
import { buildPlayerStats } from './stats';

const players: Player[] = [
  { id: 'p1', displayName: 'Thomas' },
  { id: 'p2', displayName: 'Julie' },
];

function match(id: string, result?: MatchResult): Match {
  return {
    id,
    homeTeam: 'Bayonne',
    awayTeam: 'Toulon',
    scheduledAt: '2026-09-05',
    result,
  };
}

function prediction(
  playerId: string,
  matchId: string,
  outcome: MatchOutcome,
  bonuses: Partial<Prediction> = {},
): Prediction {
  return {
    id: `pred-${playerId}-${matchId}`,
    playerId,
    matchId,
    outcome,
    offensiveBonusPredicted: false,
    defensiveBonusPredicted: false,
    ...bonuses,
  };
}

const homeWin: MatchResult = {
  outcome: MatchOutcome.HOME,
  offensiveBonusAwarded: true,
  defensiveBonusAwarded: false,
};
const draw: MatchResult = {
  outcome: MatchOutcome.DRAW,
  offensiveBonusAwarded: false,
  defensiveBonusAwarded: false,
};

const matchdays: Matchday[] = [
  {
    id: 'md1',
    label: 'J1',
    date: '2026-09-05',
    matches: [match('md1-m1', homeWin), match('md1-m2', draw)],
  },
  {
    id: 'md2',
    label: 'J2',
    date: '2026-09-12',
    matches: [match('md2-m1', homeWin)],
  },
  // No result yet: ignored, even with predictions on it.
  { id: 'md3', label: 'J3', date: '2026-09-19', matches: [match('md3-m1')] },
];

describe('buildPlayerStats', () => {
  const stats = buildPlayerStats(
    players,
    matchdays,
    new Map([
      [
        'p1',
        [
          // md1: 3 + 1 (off) + 0 = 4, then draw 4 + 2 = 6 → 10
          prediction('p1', 'md1-m1', MatchOutcome.HOME, {
            offensiveBonusPredicted: true,
            defensiveBonusPredicted: true,
          }),
          prediction('p1', 'md1-m2', MatchOutcome.DRAW),
          // md2: wrong → 0
          prediction('p1', 'md2-m1', MatchOutcome.AWAY),
          prediction('p1', 'md3-m1', MatchOutcome.HOME),
        ],
      ],
      [
        'p2',
        [
          // md1: 3 + 2 = 5
          prediction('p2', 'md1-m1', MatchOutcome.HOME, {
            offensiveBonusPredicted: true,
          }),
        ],
      ],
    ]),
  );
  const [thomas, julie] = stats;

  it('counts predictions, correct outcomes and draws on played matches only', () => {
    expect(thomas.predictedMatches).toBe(3);
    expect(thomas.correctOutcomes).toBe(2);
    expect(thomas.correctDraws).toBe(1);
    expect(julie.predictedMatches).toBe(1);
  });

  it('sums the bonus points with the shared scoring rule', () => {
    expect(thomas.bonusPoints).toBe(3);
    expect(julie.bonusPoints).toBe(2);
  });

  it('keeps the best single matchday', () => {
    expect(thomas.bestMatchday).toEqual({ label: 'J1', points: 10 });
    expect(julie.bestMatchday).toEqual({ label: 'J1', points: 5 });
  });

  it('awards a matchday win only to the top scorer, and nobody when no one scored', () => {
    expect(thomas.matchdayWins).toBe(1);
    expect(julie.matchdayWins).toBe(0);
  });

  it('counts a matchday win for every player sharing the top score', () => {
    const [first, second] = buildPlayerStats(
      players,
      [matchdays[1]],
      new Map([
        ['p1', [prediction('p1', 'md2-m1', MatchOutcome.HOME)]],
        ['p2', [prediction('p2', 'md2-m1', MatchOutcome.HOME)]],
      ]),
    );
    expect(first.matchdayWins).toBe(1);
    expect(second.matchdayWins).toBe(1);
  });

  it('gives empty stats to a player without predictions', () => {
    const [entry] = buildPlayerStats(players.slice(0, 1), matchdays, new Map());
    expect(entry).toEqual({
      playerId: 'p1',
      displayName: 'Thomas',
      predictedMatches: 0,
      correctOutcomes: 0,
      correctDraws: 0,
      bonusPoints: 0,
      matchdayWins: 0,
      bestMatchday: null,
    });
  });
});

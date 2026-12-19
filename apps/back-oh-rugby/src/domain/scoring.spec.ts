import { describe, expect, it } from 'vitest';
import {
  Match,
  Matchday,
  MatchdayStatus,
  MatchOutcome,
  Player,
  Prediction,
} from '@org/models';
import {
  buildRanking,
  findMatch,
  getMatchdayStatus,
  scorePrediction,
} from './scoring';

function makeMatch(overrides: Partial<Match> = {}): Match {
  return {
    id: 'md1-m1',
    homeTeam: 'Bayonne',
    awayTeam: 'Toulon',
    scheduledAt: '2026-07-05',
    ...overrides,
  };
}

function makePrediction(overrides: Partial<Prediction> = {}): Prediction {
  return {
    id: 'pred-p1-md1-m1',
    playerId: 'p1',
    matchId: 'md1-m1',
    outcome: MatchOutcome.HOME,
    offensiveBonusPredicted: false,
    defensiveBonusPredicted: false,
    ...overrides,
  };
}

describe('scorePrediction', () => {
  it('returns 0 when the match has no result yet', () => {
    expect(scorePrediction(makePrediction(), makeMatch())).toBe(0);
  });

  it('returns 0 when the predicted outcome is wrong', () => {
    const match = makeMatch({
      result: {
        outcome: MatchOutcome.AWAY,
        offensiveBonusAwarded: false,
        defensiveBonusAwarded: false,
      },
    });
    expect(
      scorePrediction(makePrediction({ outcome: MatchOutcome.HOME }), match),
    ).toBe(0);
  });

  it('awards 1 point per bonus when correctly predicting it will be awarded', () => {
    const match = makeMatch({
      result: {
        outcome: MatchOutcome.HOME,
        offensiveBonusAwarded: true,
        defensiveBonusAwarded: true,
      },
    });
    const prediction = makePrediction({
      outcome: MatchOutcome.HOME,
      offensiveBonusPredicted: true,
      defensiveBonusPredicted: true,
    });
    expect(scorePrediction(prediction, match)).toBe(5);
  });

  it('awards 1 point per bonus when correctly predicting it will NOT be awarded', () => {
    const match = makeMatch({
      result: {
        outcome: MatchOutcome.HOME,
        offensiveBonusAwarded: false,
        defensiveBonusAwarded: false,
      },
    });
    expect(
      scorePrediction(makePrediction({ outcome: MatchOutcome.HOME }), match),
    ).toBe(5);
  });

  it('gives no bonus points when a bonus prediction is wrong, in either direction', () => {
    const match = makeMatch({
      result: {
        outcome: MatchOutcome.HOME,
        offensiveBonusAwarded: false,
        defensiveBonusAwarded: true,
      },
    });
    const prediction = makePrediction({
      outcome: MatchOutcome.HOME,
      offensiveBonusPredicted: true,
      defensiveBonusPredicted: false,
    });
    expect(scorePrediction(prediction, match)).toBe(3);
  });

  it('returns 6 for a correct draw prediction with both bonuses correctly predicted absent', () => {
    const match = makeMatch({
      result: {
        outcome: MatchOutcome.DRAW,
        offensiveBonusAwarded: false,
        defensiveBonusAwarded: false,
      },
    });
    expect(
      scorePrediction(makePrediction({ outcome: MatchOutcome.DRAW }), match),
    ).toBe(6);
  });

  it('does not award bonus points when the outcome prediction is wrong', () => {
    const match = makeMatch({
      result: {
        outcome: MatchOutcome.HOME,
        offensiveBonusAwarded: true,
        defensiveBonusAwarded: true,
      },
    });
    const prediction = makePrediction({
      outcome: MatchOutcome.AWAY,
      offensiveBonusPredicted: true,
      defensiveBonusPredicted: true,
    });
    expect(scorePrediction(prediction, match)).toBe(0);
  });
});

describe('getMatchdayStatus', () => {
  const matchday: Matchday = {
    id: 'md1',
    label: 'J1',
    date: '2026-07-05',
    matches: [],
  };

  it('is UPCOMING before the Monday of match week', () => {
    expect(getMatchdayStatus({ ...matchday, date: '2099-01-04' })).toBe(
      MatchdayStatus.UPCOMING,
    );
  });

  it('is LOCKED after the Saturday 14:00 deadline of match week', () => {
    expect(getMatchdayStatus({ ...matchday, date: '2000-01-02' })).toBe(
      MatchdayStatus.LOCKED,
    );
  });

  // Deadlines are French time whatever the machine timezone (UTC on Lambda).
  describe('in winter (UTC+1)', () => {
    const winter = { ...matchday, date: '2026-12-19' }; // Saturday

    it('opens on Monday 00:00 Paris time', () => {
      expect(getMatchdayStatus(winter, new Date('2026-12-13T22:59:59Z'))).toBe(
        MatchdayStatus.UPCOMING,
      );
      expect(getMatchdayStatus(winter, new Date('2026-12-13T23:00:00Z'))).toBe(
        MatchdayStatus.ACTIVE,
      );
    });

    it('locks on Saturday 14:00 Paris time (13:00 UTC)', () => {
      expect(getMatchdayStatus(winter, new Date('2026-12-19T12:59:59Z'))).toBe(
        MatchdayStatus.ACTIVE,
      );
      expect(getMatchdayStatus(winter, new Date('2026-12-19T13:00:00Z'))).toBe(
        MatchdayStatus.LOCKED,
      );
    });
  });

  describe('in summer (UTC+2)', () => {
    const summer = { ...matchday, date: '2026-09-05' }; // Saturday

    it('locks on Saturday 14:00 Paris time (12:00 UTC)', () => {
      expect(getMatchdayStatus(summer, new Date('2026-09-05T11:59:59Z'))).toBe(
        MatchdayStatus.ACTIVE,
      );
      expect(getMatchdayStatus(summer, new Date('2026-09-05T12:00:00Z'))).toBe(
        MatchdayStatus.LOCKED,
      );
    });
  });

  it('uses the right offset right after the autumn DST switch', () => {
    // Clocks go back on Sunday 2026-10-25: the following Monday 00:00 is
    // already CET (UTC+1), not CEST.
    const md = { ...matchday, date: '2026-10-31' };
    expect(getMatchdayStatus(md, new Date('2026-10-25T22:59:59Z'))).toBe(
      MatchdayStatus.UPCOMING,
    );
    expect(getMatchdayStatus(md, new Date('2026-10-25T23:00:00Z'))).toBe(
      MatchdayStatus.ACTIVE,
    );
  });
});

describe('findMatch', () => {
  it('locates the matchday owning a given match id', () => {
    const matchdays: Matchday[] = [
      {
        id: 'md1',
        label: 'J1',
        date: '2026-07-05',
        matches: [makeMatch({ id: 'md1-m1' })],
      },
      {
        id: 'md2',
        label: 'J2',
        date: '2026-07-12',
        matches: [makeMatch({ id: 'md2-m1' })],
      },
    ];
    const found = findMatch(matchdays, 'md2-m1');
    expect(found?.matchday.id).toBe('md2');
    expect(found?.match.id).toBe('md2-m1');
  });

  it('returns undefined when the match does not exist', () => {
    expect(findMatch([], 'unknown')).toBeUndefined();
  });
});

describe('buildRanking', () => {
  it('sorts players by total points and assigns ranks', () => {
    const players: Player[] = [
      { id: 'p1', displayName: 'Thomas' },
      { id: 'p2', displayName: 'Nicolas' },
    ];
    const matchdays: Matchday[] = [
      {
        id: 'md1',
        label: 'J1',
        date: '2026-07-05',
        matches: [
          makeMatch({
            id: 'md1-m1',
            result: {
              outcome: MatchOutcome.HOME,
              offensiveBonusAwarded: false,
              defensiveBonusAwarded: false,
            },
          }),
        ],
      },
    ];
    const predictionsByPlayer = new Map<string, Prediction[]>([
      ['p1', [makePrediction({ playerId: 'p1', outcome: MatchOutcome.HOME })]],
      ['p2', [makePrediction({ playerId: 'p2', outcome: MatchOutcome.AWAY })]],
    ]);

    const ranking = buildRanking(players, matchdays, predictionsByPlayer);

    expect(ranking).toEqual([
      { playerId: 'p1', displayName: 'Thomas', points: 5, rank: 1 },
      { playerId: 'p2', displayName: 'Nicolas', points: 0, rank: 2 },
    ]);
  });

  it('gives a player with no prediction 0 points without excluding them from ranking', () => {
    const players: Player[] = [{ id: 'p1', displayName: 'Thomas' }];
    const matchdays: Matchday[] = [
      {
        id: 'md1',
        label: 'J1',
        date: '2026-07-05',
        matches: [
          makeMatch({
            id: 'md1-m1',
            result: {
              outcome: MatchOutcome.HOME,
              offensiveBonusAwarded: false,
              defensiveBonusAwarded: false,
            },
          }),
        ],
      },
    ];

    const ranking = buildRanking(players, matchdays, new Map());

    expect(ranking).toEqual([
      { playerId: 'p1', displayName: 'Thomas', points: 0, rank: 1 },
    ]);
  });
});

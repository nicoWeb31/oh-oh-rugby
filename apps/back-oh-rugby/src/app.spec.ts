import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Matchday, MatchOutcome } from '@org/models';

// In-memory stand-ins for the DynamoDB repositories: these tests cover the
// HTTP layer (auth checks, status codes), not persistence.
const matchdays: Record<string, Matchday> = {};
const predictions: Record<string, unknown[]> = {};

vi.mock('./repositories/player.repository', () => ({
  getPlayer: vi.fn(async (id: string) =>
    id === 'p1' ? { id: 'p1', displayName: 'Thomas' } : undefined,
  ),
  verifyCode: vi.fn(
    async (id: string, code: string) => id === 'p1' && code === 'P1-CODE',
  ),
  listPlayers: vi.fn(async () => [{ id: 'p1', displayName: 'Thomas' }]),
}));
vi.mock('./repositories/matchday.repository', () => ({
  getMatchdayById: vi.fn(async (id: string) =>
    matchdays[id] ? structuredClone(matchdays[id]) : undefined,
  ),
  getMatchdaysByIds: vi.fn(async () => Object.values(matchdays)),
  putMatchday: vi.fn(async (matchday: Matchday) => {
    matchdays[matchday.id] = matchday;
  }),
}));
vi.mock('./repositories/prediction.repository', () => ({
  getPredictionsByPlayer: vi.fn(async (id: string) => predictions[id] ?? []),
  putPrediction: vi.fn(),
}));
vi.mock('./repositories/competition.repository', () => ({
  getCompetition: vi.fn(),
}));

import { createApp } from './app';
import * as competitionRepository from './repositories/competition.repository';

const RESULT = {
  outcome: MatchOutcome.HOME,
  offensiveBonusAwarded: false,
  defensiveBonusAwarded: true,
};

function matchday(id: string, date: string): Matchday {
  return {
    id,
    label: id,
    date,
    matches: [
      {
        id: `${id}-m1`,
        homeTeam: 'Bayonne',
        awayTeam: 'Toulon',
        scheduledAt: date,
      },
    ],
  };
}

describe('GET /api/health', () => {
  it('returns the app version', async () => {
    const response = await request(createApp()).get('/api/health');
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ok', version: '0.4.0' });
  });
});

describe('GET /api/stats', () => {
  it('requires a competitionId', async () => {
    const response = await request(createApp()).get('/api/stats');
    expect(response.status).toBe(400);
  });

  it('returns one stats entry per player', async () => {
    vi.mocked(competitionRepository.getCompetition).mockResolvedValueOnce({
      id: 'comp1',
      name: 'Top 14',
      season: '2026-2027',
      matchdayIds: [],
      status: 'active',
    });
    const response = await request(createApp()).get(
      '/api/stats?competitionId=comp1',
    );
    expect(response.status).toBe(200);
    expect(response.body).toEqual([
      expect.objectContaining({ playerId: 'p1', predictedMatches: 0 }),
    ]);
  });
});

describe('API security', () => {
  const app = createApp();

  beforeEach(() => {
    process.env.ADMIN_CODE = 'ADMIN-CODE';
    matchdays['md1'] = matchday('md1', '2000-01-01'); // locked, in the past
    matchdays['md99'] = matchday('md99', '2099-01-03'); // upcoming
    predictions['p1'] = [
      {
        id: 'pred-p1-md1-m1',
        playerId: 'p1',
        matchId: 'md1-m1',
        outcome: MatchOutcome.HOME,
        offensiveBonusPredicted: false,
        defensiveBonusPredicted: false,
      },
    ];
  });

  afterEach(() => {
    delete process.env.ADMIN_CODE;
  });

  describe('PUT /api/matches/:matchId/result', () => {
    it('rejects a request without the admin code', async () => {
      const res = await request(app)
        .put('/api/matches/md1-m1/result')
        .send(RESULT);
      expect(res.status).toBe(401);
      expect(matchdays['md1'].matches[0].result).toBeUndefined();
    });

    it('rejects a wrong admin code', async () => {
      const res = await request(app)
        .put('/api/matches/md1-m1/result')
        .set('X-Admin-Code', 'nope')
        .send(RESULT);
      expect(res.status).toBe(401);
    });

    it('rejects everything when ADMIN_CODE is not configured', async () => {
      delete process.env.ADMIN_CODE;
      const res = await request(app)
        .put('/api/matches/md1-m1/result')
        .set('X-Admin-Code', '')
        .send(RESULT);
      expect(res.status).toBe(401);
    });

    it('records the result with the admin code', async () => {
      const res = await request(app)
        .put('/api/matches/md1-m1/result')
        .set('X-Admin-Code', 'ADMIN-CODE')
        .send(RESULT);
      expect(res.status).toBe(200);
      expect(matchdays['md1'].matches[0].result).toEqual(RESULT);
    });

    it('refuses a result for an upcoming matchday', async () => {
      const res = await request(app)
        .put('/api/matches/md99-m1/result')
        .set('X-Admin-Code', 'ADMIN-CODE')
        .send(RESULT);
      expect(res.status).toBe(409);
    });
  });

  describe('POST /api/auth/admin', () => {
    it('accepts the admin code and rejects anything else', async () => {
      expect(
        (
          await request(app)
            .post('/api/auth/admin')
            .send({ code: 'ADMIN-CODE' })
        ).status,
      ).toBe(200);
      expect(
        (await request(app).post('/api/auth/admin').send({ code: 'nope' }))
          .status,
      ).toBe(401);
    });
  });

  describe('GET /api/predictions', () => {
    it('rejects a request without the player code', async () => {
      const res = await request(app).get('/api/predictions?playerId=p1');
      expect(res.status).toBe(401);
    });

    it("rejects another player's code", async () => {
      const res = await request(app)
        .get('/api/predictions?playerId=p1')
        .set('X-Player-Code', 'P2-CODE');
      expect(res.status).toBe(401);
    });

    it('returns the predictions with the right code', async () => {
      const res = await request(app)
        .get('/api/predictions?playerId=p1&matchdayId=md1')
        .set('X-Player-Code', 'P1-CODE');
      expect(res.status).toBe(200);
      expect(res.body).toHaveLength(1);
    });
  });
});

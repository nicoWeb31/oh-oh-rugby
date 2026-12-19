import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Matchday, MatchdayStatus, PlayerStats } from '@org/models';
import { MatchdayService } from '../../services/matchday.service';
import { RankingService } from '../../services/ranking.service';

interface StatCard {
  icon: string;
  title: string;
  hint: string;
  lines: { name: string; value: string }[];
}

@Component({
  selector: 'oh-rugby-ranking',
  imports: [RouterLink],
  template: `
    <div class="ranking-page">
      <div class="page-header">
        <a routerLink="/" class="back">← RETOUR</a>
        <h2>CLASSEMENT</h2>
        <span></span>
      </div>

      <div class="tabs">
        <button
          class="tab"
          [class.active]="tab() === 'global'"
          (click)="tab.set('global')"
        >
          GÉNÉRAL
        </button>
        @for (md of playedMatchdays(); track md.id) {
          <button
            class="tab"
            [class.active]="tab() === md.id"
            (click)="selectTab(md.id)"
          >
            {{ md.label }}
          </button>
        }
      </div>

      <table class="leaderboard">
        <thead>
          <tr>
            <th>#</th>
            <th>JOUEUR</th>
            <th>PTS</th>
          </tr>
        </thead>
        <tbody>
          @for (entry of currentRanking(); track entry.playerId) {
            <tr [class.top1]="entry.rank === 1">
              <td class="rank">
                @if (entry.rank === 1) {
                  🥇
                } @else if (entry.rank === 2) {
                  🥈
                } @else if (entry.rank === 3) {
                  🥉
                } @else {
                  {{ entry.rank }}
                }
              </td>
              <td class="player-name">{{ entry.displayName }}</td>
              <td class="points">{{ entry.points }}</td>
            </tr>
          }
        </tbody>
      </table>

      @if (tab() === 'global' && statCards().length) {
        <section class="stats">
          <h3>LES STATS</h3>
          <div class="stat-grid">
            @for (card of statCards(); track card.title) {
              <div class="stat-card">
                <div class="stat-title">
                  <span class="stat-icon">{{ card.icon }}</span>
                  {{ card.title }}
                </div>
                <p class="stat-hint">{{ card.hint }}</p>
                <ol>
                  @for (line of card.lines; track line.name) {
                    <li>
                      <span class="stat-name">{{ line.name }}</span>
                      <span class="stat-value">{{ line.value }}</span>
                    </li>
                  }
                </ol>
              </div>
            }
          </div>
        </section>
      }
    </div>
  `,
  styles: [
    `
      .ranking-page {
        display: flex;
        flex-direction: column;
        gap: 1.5rem;
      }
      .page-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        border-bottom: 2px solid var(--gold);
        padding-bottom: 1rem;
      }
      .back {
        color: var(--muted);
        text-decoration: none;
        font-size: 0.75rem;
        letter-spacing: 2px;
      }
      .back:hover {
        color: var(--gold);
      }
      h2 {
        font-size: 1.5rem;
        font-weight: 900;
        letter-spacing: 6px;
        color: var(--gold);
        margin: 0;
      }

      .tabs {
        display: flex;
        flex-wrap: wrap;
        gap: 0.4rem;
        overflow-x: auto;
        padding-bottom: 0.25rem;
      }
      .tab {
        font-size: 0.65rem;
        font-weight: 900;
        letter-spacing: 2px;
        padding: 0.4rem 0.75rem;
        border: 1px solid var(--border);
        background: transparent;
        color: var(--muted);
        cursor: pointer;
      }
      .tab:hover {
        border-color: var(--gold);
        color: var(--gold);
      }
      .tab.active {
        background: var(--gold);
        border-color: var(--gold);
        color: var(--bg);
      }

      .leaderboard {
        width: 100%;
        border-collapse: collapse;
      }
      .leaderboard th {
        font-size: 0.65rem;
        letter-spacing: 3px;
        color: var(--muted);
        text-align: left;
        padding: 0.5rem;
        border-bottom: 1px solid var(--border);
      }
      .leaderboard td {
        padding: 0.9rem 0.5rem;
        border-bottom: 1px solid var(--border);
      }
      .leaderboard tr:last-child td {
        border-bottom: none;
      }
      .leaderboard tr.top1 {
        background: rgba(232, 200, 74, 0.06);
      }

      .rank {
        font-size: 1.1rem;
        width: 2.5rem;
      }
      .player-name {
        font-size: 1.1rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 2px;
      }
      .points {
        font-size: 1.8rem;
        font-weight: 900;
        color: var(--gold);
        text-align: right;
        font-variant-numeric: tabular-nums;
        letter-spacing: -1px;
      }
      .leaderboard tr.top1 .points {
        font-size: 2.2rem;
      }

      .stats {
        display: flex;
        flex-direction: column;
        gap: 0.75rem;
        margin-top: 1rem;
      }
      h3 {
        font-size: 0.75rem;
        letter-spacing: 4px;
        color: var(--muted);
        margin: 0;
      }
      .stat-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
        gap: 0.75rem;
      }
      .stat-card {
        background: var(--bg2);
        border: 1px solid var(--border);
        padding: 0.75rem 0.9rem;
      }
      .stat-title {
        font-size: 0.7rem;
        font-weight: 900;
        letter-spacing: 2px;
        color: var(--gold);
      }
      .stat-icon {
        margin-right: 0.3rem;
      }
      .stat-hint {
        font-size: 0.65rem;
        color: var(--muted);
        margin: 0.15rem 0 0.5rem;
      }
      .stat-card ol {
        list-style: none;
        display: flex;
        flex-direction: column;
        gap: 0.25rem;
      }
      .stat-card li {
        display: flex;
        justify-content: space-between;
        gap: 0.5rem;
        font-size: 0.8rem;
      }
      .stat-card li:first-child {
        font-weight: 700;
      }
      .stat-name {
        text-transform: uppercase;
        letter-spacing: 1px;
      }
      .stat-value {
        color: var(--muted);
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
      }
      .stat-card li:first-child .stat-value {
        color: var(--text);
      }
    `,
  ],
})
export class RankingComponent {
  private matchdayService = inject(MatchdayService);
  private rankingService = inject(RankingService);

  tab = signal<string>('global');

  playedMatchdays = computed<Matchday[]>(() =>
    this.matchdayService
      .getAll()
      .filter(
        (md) => this.matchdayService.getStatus(md) === MatchdayStatus.LOCKED,
      ),
  );

  currentRanking = computed(() => {
    if (this.tab() === 'global') {
      return this.rankingService.getGlobal();
    }
    return this.rankingService.getForMatchday(this.tab());
  });

  // Top 3 of each fun stat; players with nothing to show are left out.
  statCards = computed<StatCard[]>(() => {
    const stats = this.rankingService.stats();
    const top = (
      eligible: (entry: PlayerStats) => boolean,
      score: (entry: PlayerStats) => number,
      label: (entry: PlayerStats) => string,
    ) =>
      stats
        .filter(eligible)
        .sort((first, second) => score(second) - score(first))
        .slice(0, 3)
        .map((entry) => ({ name: entry.displayName, value: label(entry) }));
    const accuracy = (entry: PlayerStats) =>
      entry.correctOutcomes / entry.predictedMatches;

    return [
      {
        icon: '🎯',
        title: 'PRÉCISION',
        hint: 'Issues trouvées',
        lines: top(
          (entry) => entry.predictedMatches > 0,
          accuracy,
          (entry) =>
            `${Math.round(accuracy(entry) * 100)} % (${entry.correctOutcomes}/${entry.predictedMatches})`,
        ),
      },
      {
        icon: '⚡',
        title: 'ROI DES BONUS',
        hint: 'Points gagnés grâce aux bonus',
        lines: top(
          (entry) => entry.bonusPoints > 0,
          (entry) => entry.bonusPoints,
          (entry) => `${entry.bonusPoints} PTS`,
        ),
      },
      {
        icon: '👑',
        title: 'ROI DES JOURNÉES',
        hint: 'Journées terminées en tête',
        lines: top(
          (entry) => entry.matchdayWins > 0,
          (entry) => entry.matchdayWins,
          (entry) => `${entry.matchdayWins}×`,
        ),
      },
      {
        icon: '🔥',
        title: 'MEILLEURE JOURNÉE',
        hint: 'Plus gros score sur une journée',
        lines: top(
          (entry) => (entry.bestMatchday?.points ?? 0) > 0,
          (entry) => entry.bestMatchday?.points ?? 0,
          (entry) =>
            `${entry.bestMatchday?.points} PTS · ${entry.bestMatchday?.label}`,
        ),
      },
      {
        icon: '🤝',
        title: 'SPÉCIALISTE DU NUL',
        hint: 'Matchs nuls bien vus',
        lines: top(
          (entry) => entry.correctDraws > 0,
          (entry) => entry.correctDraws,
          (entry) => `${entry.correctDraws}`,
        ),
      },
    ].filter((card) => card.lines.length > 0);
  });

  constructor() {
    this.rankingService.loadStats();
  }

  selectTab(matchdayId: string): void {
    this.tab.set(matchdayId);
    this.rankingService.loadForMatchday(matchdayId);
  }
}

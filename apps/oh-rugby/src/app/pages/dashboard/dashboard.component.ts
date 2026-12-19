import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatchdayService } from '../../services/matchday.service';
import { RankingService } from '../../services/ranking.service';
import { FormatDatePipe } from '../../pipes/format-date.pipe';

@Component({
  selector: 'oh-rugby-dashboard',
  imports: [RouterLink, FormatDatePipe],
  template: `
    <div class="dashboard">
      @if (competition()) {
        <div class="competition-banner">
          <span class="season">{{ competition()!.season }}</span>
          <h2 class="competition-name">{{ competition()!.name }}</h2>
        </div>
      }

      @if (activeMatchday()) {
        <section class="active-card">
          <div class="active-badge">ACTIVE</div>
          <div class="active-label">{{ activeMatchday()!.label }}</div>
          <p class="active-hint">
            Les pronostics sont ouverts jusqu'au samedi 14h
          </p>
          <a
            [routerLink]="['/matchday', activeMatchday()!.id]"
            class="btn-primary"
          >
            SAISIR MES PRONOSTICS →
          </a>
        </section>
      } @else {
        <section class="no-active">
          <span>AUCUNE JOURNÉE ACTIVE</span>
        </section>
      }

      <section class="matchdays-grid">
        @for (md of allMatchdays(); track md.id) {
          <a
            [routerLink]="['/matchday', md.id]"
            class="md-card"
            [class]="statusClass(md.id)"
          >
            <span class="md-label">{{ md.label }}</span>
            <span class="md-date">{{ md.date | formatDate }}</span>
            <span class="md-status">{{ statusLabel(md.id) }}</span>
          </a>
        }
      </section>

      <div class="quick-ranking card">
        <h3>CLASSEMENT GÉNÉRAL</h3>
        <table class="ranking-table">
          <thead>
            <tr>
              <th>#</th>
              <th>JOUEUR</th>
              <th>PTS</th>
            </tr>
          </thead>
          <tbody>
            @for (entry of globalRanking(); track entry.playerId) {
              <tr>
                <td class="rank">{{ entry.rank }}</td>
                <td>{{ entry.displayName }}</td>
                <td class="points">{{ entry.points }}</td>
              </tr>
            }
          </tbody>
        </table>
        <a routerLink="/ranking" class="btn-secondary"
          >VOIR LE CLASSEMENT COMPLET →</a
        >
      </div>
    </div>
  `,
  styles: [
    `
      .dashboard {
        display: flex;
        flex-direction: column;
        gap: 2rem;
      }
      .competition-banner {
        text-align: center;
        padding-bottom: 0.25rem;
      }
      .season {
        font-family: var(--font-display);
        font-size: 0.85rem;
        font-weight: 700;
        color: var(--gold);
        letter-spacing: 4px;
        text-transform: uppercase;
      }
      .competition-name {
        font-size: 2.75rem;
        line-height: 1.05;
        letter-spacing: 5px;
        margin: 0.25rem 0 0;
      }

      .active-card {
        position: relative;
        overflow: hidden;
        border: 1px solid var(--gold);
        border-radius: var(--radius);
        padding: 1.75rem 1.5rem;
        text-align: center;
        background:
          radial-gradient(
            ellipse at top,
            rgba(242, 207, 79, 0.16),
            transparent 70%
          ),
          var(--surface);
        box-shadow: 0 10px 30px rgba(0, 0, 0, 0.35);
      }
      .active-badge {
        display: inline-block;
        background: var(--gold);
        color: var(--bg);
        font-family: var(--font-display);
        font-size: 0.8rem;
        font-weight: 900;
        letter-spacing: 3px;
        padding: 0.15rem 0.75rem;
        border-radius: 999px;
        margin-bottom: 0.5rem;
      }
      .active-label {
        font-family: var(--font-display);
        font-size: 3.5rem;
        font-weight: 900;
        color: var(--gold);
        line-height: 1;
      }
      .active-hint {
        font-size: 0.95rem;
        color: var(--text-dim);
        margin: 0.6rem 0 1.4rem;
      }
      .no-active {
        border: 1px dashed var(--border-strong);
        border-radius: var(--radius);
        padding: 1.1rem;
        text-align: center;
        color: var(--text-dim);
        font-family: var(--font-display);
        font-size: 0.9rem;
        font-weight: 700;
        letter-spacing: 3px;
      }

      .matchdays-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(96px, 1fr));
        gap: 0.6rem;
      }
      .md-card {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 0.1rem;
        background: var(--surface);
        border: 1px solid var(--border);
        border-radius: var(--radius-sm);
        padding: 0.6rem 0.25rem;
        text-decoration: none;
        color: var(--text);
        transition:
          border-color 0.15s,
          transform 0.15s;
      }
      .md-card:hover {
        border-color: var(--gold);
        transform: translateY(-2px);
      }
      .md-card.active {
        border-color: var(--gold);
        background: var(--gold-soft);
      }
      .md-label {
        font-family: var(--font-display);
        font-size: 1.2rem;
        font-weight: 900;
      }
      .md-card.locked .md-label {
        color: var(--text-dim);
      }
      .md-date {
        font-size: 0.75rem;
        color: var(--muted);
      }
      .md-status {
        font-family: var(--font-display);
        font-size: 0.7rem;
        font-weight: 700;
        letter-spacing: 1.5px;
        color: var(--muted);
      }
      .md-card.active .md-status {
        color: var(--gold);
      }

      .quick-ranking {
        padding: 1.25rem;
      }
      .quick-ranking h3 {
        font-size: 1rem;
        letter-spacing: 3px;
        color: var(--gold);
        margin-bottom: 0.75rem;
      }
      .ranking-table {
        width: 100%;
        border-collapse: collapse;
        margin-bottom: 1.25rem;
      }
      .ranking-table th {
        font-family: var(--font-display);
        font-size: 0.75rem;
        font-weight: 700;
        letter-spacing: 2px;
        color: var(--muted);
        text-align: left;
        padding: 0.35rem 0.5rem;
        border-bottom: 1px solid var(--border);
      }
      .ranking-table th:last-child {
        text-align: right;
      }
      .ranking-table td {
        padding: 0.65rem 0.5rem;
        border-bottom: 1px solid var(--border);
        font-size: 1rem;
        font-weight: 500;
      }
      .ranking-table tr:last-child td {
        border-bottom: none;
      }
      .ranking-table .rank {
        color: var(--gold);
        font-family: var(--font-display);
        font-weight: 900;
        width: 2rem;
      }
      .ranking-table .points {
        font-family: var(--font-display);
        font-size: 1.15rem;
        font-weight: 900;
        text-align: right;
        font-variant-numeric: tabular-nums;
      }
    `,
  ],
})
export class DashboardComponent {
  private matchdayService = inject(MatchdayService);
  private rankingService = inject(RankingService);

  competition = this.matchdayService.competition;
  allMatchdays = computed(() => this.matchdayService.getAll());
  activeMatchday = computed(() => this.matchdayService.getActive());
  globalRanking = computed(() => this.rankingService.getGlobal());

  statusClass(id: string): string {
    const md = this.matchdayService.getById(id);
    if (!md) return '';
    return this.matchdayService.getStatus(md).toLowerCase();
  }

  statusLabel(id: string): string {
    const md = this.matchdayService.getById(id);
    if (!md) return '';
    const s = this.matchdayService.getStatus(md);
    return { ACTIVE: 'ACTIVE', LOCKED: 'JOUÉ', UPCOMING: 'À VENIR' }[s];
  }
}

import { Component, inject } from '@angular/core';
import {
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet,
} from '@angular/router';
import { PlayerService } from './services/player.service';
import { MatchdayService } from './services/matchday.service';
import { RankingService } from './services/ranking.service';
import { APP_VERSION } from '@org/models';

@Component({
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  selector: 'oh-rugby-root',
  template: `
    <div class="app-shell">
      <header class="nav">
        <a routerLink="/" class="nav-logo">
          <span class="logo-oh">OH</span><span class="logo-rugby">RUGBY</span>
          <span class="app-version">V{{ version }}</span>
        </a>
        <nav class="nav-links">
          <a
            routerLink="/"
            class="nav-link"
            routerLinkActive="active"
            [routerLinkActiveOptions]="{ exact: true }"
            >ACCUEIL</a
          >
          <a routerLink="/ranking" class="nav-link" routerLinkActive="active"
            >CLASSEMENT</a
          >
        </nav>
        @if (playerService.currentPlayer(); as player) {
          <div class="player-info">
            <span class="player-label">JOUEUR</span>
            <span class="player-name">{{ player.displayName }}</span>
            <button class="logout" (click)="logout()">CHANGER</button>
          </div>
        }
      </header>

      <main class="main-content">
        <router-outlet />
      </main>

      <footer class="footer">
        <span>OH RUGBY © 2026</span>
        <span>TOP 14 PRONOSTICS</span>
      </footer>
    </div>
  `,
  styles: [
    `
      .app-shell {
        min-height: 100vh;
        display: flex;
        flex-direction: column;
      }
      .nav {
        display: flex;
        align-items: center;
        justify-content: space-between;
        flex-wrap: wrap;
        row-gap: 0.6rem;
        padding: 0.8rem 1.5rem;
        border-bottom: 2px solid var(--gold);
        background: rgba(12, 12, 17, 0.85);
        backdrop-filter: blur(10px);
        position: sticky;
        top: 0;
        z-index: 100;
      }
      .nav-logo {
        text-decoration: none;
        display: flex;
        align-items: center;
        gap: 0.1rem;
        font-family: var(--font-display);
      }
      .logo-oh {
        font-size: 1.6rem;
        font-weight: 900;
        color: var(--gold);
        letter-spacing: -1px;
      }
      .logo-rugby {
        font-size: 1.6rem;
        font-weight: 900;
        color: var(--text);
        letter-spacing: 2px;
      }
      .app-version {
        margin-left: 0.6rem;
        padding: 0.1rem 0.5rem;
        border: 1px solid var(--gold);
        border-radius: 999px;
        font-size: 0.75rem;
        font-weight: 700;
        letter-spacing: 1px;
        color: var(--gold);
      }
      .nav-links {
        display: flex;
        gap: 0.4rem;
      }
      .nav-link {
        color: var(--text-dim);
        text-decoration: none;
        font-family: var(--font-display);
        font-size: 0.9rem;
        font-weight: 700;
        letter-spacing: 2px;
        padding: 0.35rem 0.75rem;
        border-radius: var(--radius-sm);
        transition:
          color 0.15s,
          background 0.15s;
      }
      .nav-link:hover {
        color: var(--gold);
      }
      .nav-link.active {
        color: var(--gold);
        background: var(--gold-soft);
      }
      .player-info {
        display: flex;
        align-items: center;
        gap: 0.6rem;
      }
      .player-label {
        font-family: var(--font-display);
        font-size: 0.75rem;
        font-weight: 700;
        letter-spacing: 2px;
        color: var(--muted);
      }
      .player-name {
        font-size: 0.95rem;
        font-weight: 700;
        color: var(--text);
      }
      .logout {
        background: transparent;
        border: 1px solid var(--border-strong);
        border-radius: var(--radius-sm);
        color: var(--text-dim);
        font-size: 0.75rem;
        letter-spacing: 1.5px;
        padding: 0.25rem 0.6rem;
        cursor: pointer;
        transition:
          border-color 0.15s,
          color 0.15s;
      }
      .logout:hover {
        border-color: var(--gold);
        color: var(--gold);
      }

      @media (max-width: 640px) {
        .nav {
          padding: 0.75rem 1rem;
        }
        .nav-links {
          order: 3;
          flex-basis: 100%;
          justify-content: center;
        }
        .player-label {
          display: none;
        }
      }

      .main-content {
        flex: 1;
        max-width: 680px;
        width: 100%;
        margin: 0 auto;
        padding: 1.75rem 1rem 2.5rem;
      }
      .footer {
        display: flex;
        justify-content: space-between;
        padding: 1rem 1.5rem;
        border-top: 1px solid var(--border);
        font-family: var(--font-display);
        font-size: 0.75rem;
        font-weight: 700;
        letter-spacing: 2px;
        color: var(--muted);
      }
    `,
  ],
})
export class App {
  readonly version = APP_VERSION;
  playerService = inject(PlayerService);
  private matchdayService = inject(MatchdayService);
  private rankingService = inject(RankingService);
  private router = inject(Router);

  constructor() {
    this.playerService.load();
    this.matchdayService.load();
    this.rankingService.loadGlobal();
  }

  logout(): void {
    this.playerService.logout();
    this.router.navigateByUrl('/login');
  }
}

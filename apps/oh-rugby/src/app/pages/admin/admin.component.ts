import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Match, MatchdayStatus, MatchOutcome } from '@org/models';
import { AdminService } from '../../services/admin.service';
import { MatchdayService } from '../../services/matchday.service';
import { FormatDatePipe } from '../../pipes/format-date.pipe';
import { TeamLogoPipe } from '../../pipes/team-logo.pipe';

interface Draft {
  outcome: MatchOutcome | null;
  offensiveBonusAwarded: boolean;
  defensiveBonusAwarded: boolean;
}

@Component({
  selector: 'oh-rugby-admin',
  imports: [FormsModule, RouterLink, FormatDatePipe, TeamLogoPipe],
  template: `
    <div class="admin-page">
      <div class="page-header">
        <a routerLink="/" class="back">← RETOUR</a>
        <span class="label">ADMIN — RÉSULTATS</span>
      </div>

      @if (!admin.code()) {
        <div class="admin-login card">
          <p class="hint">Entre le code admin pour saisir les résultats.</p>
          <input
            type="password"
            class="code-input"
            placeholder="Code admin"
            autocomplete="current-password"
            [(ngModel)]="codeInput"
            (keyup.enter)="login()"
          />
          <button
            class="btn-save"
            [disabled]="!codeInput.trim() || loggingIn()"
            (click)="login()"
          >
            {{ loggingIn() ? '...' : 'ENTRER' }}
          </button>
          @if (loginError()) {
            <p class="error">{{ loginError() }}</p>
          }
        </div>
      } @else {
        @if (saveError()) {
          <p class="error">{{ saveError() }}</p>
        }

        @if (matchdaysToShow().length === 0) {
          <p class="empty">
            Aucune journée en cours ou terminée pour l'instant.
          </p>
        }

        @for (matchday of matchdaysToShow(); track matchday.id) {
          <section class="matchday-block">
            <div class="matchday-title">
              <span>{{ matchday.label }}</span>
              <span class="date">{{ matchday.date | formatDate }}</span>
            </div>

            @for (match of matchday.matches; track match.id) {
              <div class="match-row card">
                <div class="teams">
                  <span class="team home">
                    {{ match.homeTeam }}
                    <img
                      class="team-logo"
                      [src]="match.homeTeam | teamLogo"
                      [alt]="match.homeTeam"
                    />
                  </span>
                  <span class="vs">VS</span>
                  <span class="team away">
                    <img
                      class="team-logo"
                      [src]="match.awayTeam | teamLogo"
                      [alt]="match.awayTeam"
                    />
                    {{ match.awayTeam }}
                  </span>
                </div>

                <div class="outcome-btns">
                  <button
                    class="outcome-btn"
                    [class.selected]="draft(match.id).outcome === MO.HOME"
                    (click)="setOutcome(match.id, MO.HOME)"
                  >
                    DOM
                  </button>
                  <button
                    class="outcome-btn draw"
                    [class.selected]="draft(match.id).outcome === MO.DRAW"
                    (click)="setOutcome(match.id, MO.DRAW)"
                  >
                    NUL
                  </button>
                  <button
                    class="outcome-btn"
                    [class.selected]="draft(match.id).outcome === MO.AWAY"
                    (click)="setOutcome(match.id, MO.AWAY)"
                  >
                    EXT
                  </button>
                </div>

                <div class="bonus-row">
                  <label class="bonus-check">
                    <input
                      type="checkbox"
                      [checked]="draft(match.id).offensiveBonusAwarded"
                      (change)="toggleBonus(match.id, 'off')"
                    />
                    B.OFF
                  </label>
                  <label class="bonus-check">
                    <input
                      type="checkbox"
                      [checked]="draft(match.id).defensiveBonusAwarded"
                      (change)="toggleBonus(match.id, 'def')"
                    />
                    B.DEF
                  </label>
                  <button
                    class="btn-save"
                    [disabled]="!draft(match.id).outcome"
                    (click)="submit(match)"
                  >
                    {{ match.result ? 'MODIFIER' : 'VALIDER' }}
                  </button>
                  @if (savedId() === match.id) {
                    <span class="saved-hint">✓</span>
                  }
                </div>
              </div>
            }
          </section>
        }
      }
    </div>
  `,
  styles: [
    `
      .admin-page {
        display: flex;
        flex-direction: column;
        gap: 1.5rem;
      }
      .label {
        font-family: var(--font-display);
        font-size: 1.15rem;
        font-weight: 900;
        letter-spacing: 2px;
        color: var(--gold);
      }
      .empty {
        color: var(--text-dim);
        text-align: center;
        padding: 2rem 0;
      }

      .matchday-block {
        display: flex;
        flex-direction: column;
        gap: 0.6rem;
      }
      /* Extra space and a gold rule so each matchday reads as its own section
         when scrolling through several of them. */
      .matchday-block + .matchday-block {
        margin-top: 1.25rem;
        padding-top: 1.75rem;
        border-top: 2px solid var(--gold);
      }
      /* Gold header band (scoreboard style) rather than plain gold text. */
      .matchday-title {
        display: flex;
        justify-content: space-between;
        align-items: baseline;
        padding: 0.55rem 0.9rem;
        border-radius: var(--radius-sm);
        background: var(--gold);
        color: var(--bg);
        font-family: var(--font-display);
        font-size: 1.25rem;
        font-weight: 900;
        letter-spacing: 3px;
      }
      .matchday-title .date {
        font-size: 0.85rem;
        font-weight: 700;
        letter-spacing: 1px;
      }

      .match-row {
        padding: 0.9rem;
        display: flex;
        flex-direction: column;
        gap: 0.7rem;
      }
      .btn-save {
        margin-left: auto;
        padding: 0.45rem 0.9rem;
        font-size: 0.8rem;
        letter-spacing: 2px;
        background: var(--gold);
        color: var(--bg);
        border: none;
        border-radius: var(--radius-sm);
        cursor: pointer;
      }
      .btn-save:disabled {
        background: var(--surface-2);
        color: var(--muted);
        cursor: not-allowed;
      }
      .saved-hint {
        color: var(--gold);
        font-weight: 900;
      }
      .admin-login {
        display: flex;
        flex-direction: column;
        gap: 1rem;
        max-width: 340px;
        margin: 0 auto;
        width: 100%;
        padding: 1.75rem 1.5rem;
        text-align: center;
      }
      .admin-login .btn-save {
        margin-left: 0;
        padding: 0.7rem;
        font-size: 0.9rem;
      }
      .hint {
        font-size: 0.95rem;
        color: var(--text-dim);
      }
      .code-input {
        text-align: center;
      }
    `,
  ],
})
export class AdminComponent {
  private readonly matchdayService = inject(MatchdayService);
  readonly admin = inject(AdminService);
  readonly MO = MatchOutcome;

  codeInput = '';
  loggingIn = signal(false);
  loginError = signal<string | null>(null);
  saveError = signal<string | null>(null);

  private readonly drafts = signal<Record<string, Draft>>({});
  savedId = signal<string | null>(null);

  matchdaysToShow = computed(() =>
    this.matchdayService
      .getAll()
      .filter(
        (matchday) =>
          this.matchdayService.getStatus(matchday) !== MatchdayStatus.UPCOMING,
      )
      .sort((a, b) => b.date.localeCompare(a.date)),
  );

  draft(matchId: string): Draft {
    const existing = this.drafts()[matchId];
    if (existing) return existing;

    const match = this.findMatch(matchId);
    return {
      outcome: match?.result?.outcome ?? null,
      offensiveBonusAwarded: match?.result?.offensiveBonusAwarded ?? false,
      defensiveBonusAwarded: match?.result?.defensiveBonusAwarded ?? false,
    };
  }

  setOutcome(matchId: string, outcome: MatchOutcome): void {
    this.updateDraft(matchId, { outcome });
  }

  toggleBonus(matchId: string, type: 'off' | 'def'): void {
    const current = this.draft(matchId);
    this.updateDraft(matchId, {
      offensiveBonusAwarded:
        type === 'off'
          ? !current.offensiveBonusAwarded
          : current.offensiveBonusAwarded,
      defensiveBonusAwarded:
        type === 'def'
          ? !current.defensiveBonusAwarded
          : current.defensiveBonusAwarded,
    });
  }

  login(): void {
    const code = this.codeInput.trim();
    if (!code) return;
    this.loggingIn.set(true);
    this.loginError.set(null);
    this.admin.login(code, (success) => {
      this.loggingIn.set(false);
      if (!success) {
        this.loginError.set('Code admin invalide.');
        return;
      }
      this.codeInput = '';
      this.saveError.set(null);
    });
  }

  submit(match: Match): void {
    const { outcome, offensiveBonusAwarded, defensiveBonusAwarded } =
      this.draft(match.id);
    if (!outcome) return;
    this.matchdayService.submitResult(
      match.id,
      { outcome, offensiveBonusAwarded, defensiveBonusAwarded },
      (success) => {
        if (!success) {
          // A 401 also logs the admin out (see MatchdayService), which brings
          // the code form back.
          this.saveError.set('Le résultat n’a pas pu être enregistré.');
          return;
        }
        this.saveError.set(null);
        this.savedId.set(match.id);
        setTimeout(() => this.savedId.set(null), 2000);
      },
    );
  }

  private updateDraft(matchId: string, patch: Partial<Draft>): void {
    this.drafts.update((drafts) => ({
      ...drafts,
      [matchId]: { ...this.draft(matchId), ...patch },
    }));
  }

  private findMatch(matchId: string): Match | undefined {
    for (const matchday of this.matchdayService.getAll()) {
      const match = matchday.matches.find(
        (candidate) => candidate.id === matchId,
      );
      if (match) return match;
    }
    return undefined;
  }
}

import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import {
  Competition,
  getMatchdayStatus,
  Match,
  Matchday,
  MatchdayStatus,
  MatchResult,
} from '@org/models';
import { environment } from '../../environments/environment';
import { AdminService } from './admin.service';
import { RankingService } from './ranking.service';

const API_URL = environment.apiUrl;
const COMPETITION_ID = 'comp1';

@Injectable({ providedIn: 'root' })
export class MatchdayService {
  private readonly http = inject(HttpClient);
  private readonly ranking = inject(RankingService);
  private readonly admin = inject(AdminService);

  readonly competition = signal<Competition | null>(null);
  readonly matchdays = signal<Matchday[]>([]);

  load(): void {
    this.http
      .get<Competition>(`${API_URL}/competitions/${COMPETITION_ID}`)
      .subscribe({
        next: (competition) => this.competition.set(competition),
        error: (error) =>
          console.error('Impossible de charger la compétition.', error),
      });
    this.http
      .get<Matchday[]>(`${API_URL}/matchdays`, {
        params: { competitionId: COMPETITION_ID },
      })
      .subscribe({
        next: (matchdays) => this.matchdays.set(matchdays),
        error: (error) =>
          console.error('Impossible de charger les journées.', error),
      });
  }

  getAll(): Matchday[] {
    return this.matchdays();
  }

  getById(id: string): Matchday | undefined {
    return this.matchdays().find((matchday) => matchday.id === id);
  }

  // Same rule as the API (Monday 00:00 → Saturday 14:00, French time), from
  // the shared models lib — whatever the timezone of the browser.
  getStatus(matchday: Matchday): MatchdayStatus {
    return getMatchdayStatus(matchday);
  }

  getActive(): Matchday | undefined {
    return this.matchdays().find(
      (matchday) => this.getStatus(matchday) === MatchdayStatus.ACTIVE,
    );
  }

  submitResult(
    matchId: string,
    result: MatchResult,
    onDone?: (success: boolean) => void,
  ): void {
    this.http
      .put<Match>(`${API_URL}/matches/${matchId}/result`, result, {
        headers: { 'X-Admin-Code': this.admin.code() ?? '' },
      })
      .subscribe({
        next: (updatedMatch) => {
          this.matchdays.update((matchdays) =>
            matchdays.map((matchday) => ({
              ...matchday,
              matches: matchday.matches.map((match) =>
                match.id === matchId ? updatedMatch : match,
              ),
            })),
          );
          this.ranking.loadGlobal();
          onDone?.(true);
        },
        error: (error: HttpErrorResponse) => {
          console.error('Impossible de saisir le résultat.', error);
          // Code changed or revoked server-side: ask for it again.
          if (error.status === 401) this.admin.logout();
          onDone?.(false);
        },
      });
  }
}

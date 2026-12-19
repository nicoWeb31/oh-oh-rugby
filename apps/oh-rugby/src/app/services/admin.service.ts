import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { environment } from '../../environments/environment';

const API_URL = environment.apiUrl;
const STORAGE_KEY = 'oh-rugby-admin-code';

// Holds the shared admin code required by the API to record match results.
// The API checks it on every write; this service only remembers it so the
// admin doesn't have to retype it on each visit.
@Injectable({ providedIn: 'root' })
export class AdminService {
  private readonly http = inject(HttpClient);
  readonly code = signal<string | null>(this.readStoredCode());

  login(code: string, onDone: (success: boolean) => void): void {
    this.http.post(`${API_URL}/auth/admin`, { code }).subscribe({
      next: () => {
        this.code.set(code);
        try {
          localStorage.setItem(STORAGE_KEY, code);
        } catch {
          // Storage unavailable: the code stays in memory for this session.
        }
        onDone(true);
      },
      error: () => onDone(false),
    });
  }

  logout(): void {
    this.code.set(null);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Nothing to clean up.
    }
  }

  private readStoredCode(): string | null {
    try {
      return localStorage.getItem(STORAGE_KEY);
    } catch {
      return null;
    }
  }
}

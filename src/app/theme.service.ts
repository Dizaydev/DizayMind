import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, effect, inject, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private doc = inject(DOCUMENT);
  private isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  readonly dark = signal(this.savedIsDark());

  constructor() {
    effect(() => {
      const theme = this.dark() ? 'dark' : 'light';
      this.doc.documentElement.setAttribute('data-theme', theme);
      if (this.isBrowser) {
        try {
          localStorage.setItem('theme', theme);
        } catch {
          // Si el navegador bloquea el almacenamiento, el tema solo dura la sesión.
        }
      }
    });
  }

  toggle(): void {
    this.dark.update((v) => !v);
  }

  private savedIsDark(): boolean {
    if (!this.isBrowser) return false;
    try {
      return localStorage.getItem('theme') === 'dark';
    } catch {
      return false;
    }
  }
}
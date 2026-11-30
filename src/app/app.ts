import { isPlatformBrowser } from '@angular/common';
import { Component, OnInit, PLATFORM_ID, inject } from '@angular/core';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { ApiService } from './api.service';
import { Footer } from './footer/footer';
import { Header } from './header/header';
import { ChatAssistant } from './chat-assistant/chat-assistant';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, Header, Footer, ChatAssistant],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App implements OnInit {
  private api = inject(ApiService);
  private isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  protected showChat = true;
  private router = inject(Router);

  ngOnInit(): void {
    const updateVisibility = (url: string) => {
      const path = url.split(/[?#]/)[0].replace(/\/$/, '') || '/';
      this.showChat = !(/^\/(iniciar-sesion|registro|admin)(\/|$)/.test(path) || path === '/carrito');
    };
    updateVisibility(this.router.url);
    this.router.events.pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd))
      .subscribe((event) => updateVisibility(event.urlAfterRedirects));
    if (!this.isBrowser) return;
    this.api.health().subscribe({
      next: (r) => console.log(r),
      error: () => console.warn('API no disponible todavía'),
    });
  }
}

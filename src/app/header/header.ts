import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ThemeService } from '../theme.service';
import { AuthService } from '../auth/auth.service';

@Component({
  selector: 'app-header',
  imports: [RouterLink],
  templateUrl: './header.html',
  styleUrl: './header.css',
})
export class Header {
  protected theme = inject(ThemeService);
  protected auth = inject(AuthService);
  protected readonly dark = this.theme.dark;

  protected logout(): void {
    this.auth.logout().subscribe();
  }

  protected toggleTheme(): void {
    this.theme.toggle();
  }
}

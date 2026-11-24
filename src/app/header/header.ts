import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ThemeService } from '../theme.service';

@Component({
  selector: 'app-header',
  imports: [RouterLink],
  templateUrl: './header.html',
  styleUrl: './header.css',
})
export class Header {
  protected theme = inject(ThemeService);
  protected readonly dark = this.theme.dark;

  protected toggleTheme(): void {
    this.theme.toggle();
  }
}
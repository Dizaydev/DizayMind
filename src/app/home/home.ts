import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ProductService } from '../products/products.service';
import { ProductCard } from '../product-card/product-card';

@Component({
  selector: 'app-home',
  imports: [ProductCard, RouterLink],
  templateUrl: './home.html',
  styleUrl: './home.css',
})
export class Home {
  protected readonly products = inject(ProductService).all();
  protected readonly categories = ['Playeras', 'Sudaderas', 'Pantalones'];
  protected readonly newsletter = signal<'idle' | 'ok' | 'error'>('idle');

  protected subscribe(email: string): void {
    const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
    // Por ahora solo valida el formato; el guardado real llegará con el backend.
    this.newsletter.set(valid ? 'ok' : 'error');
  }
}
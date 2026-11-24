import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { ProductService } from '../products/products.service';

@Component({
  selector: 'app-product-detail',
  imports: [DecimalPipe, RouterLink],
  templateUrl: './product-detail.html',
  styleUrl: './product-detail.css',
})
export class ProductDetail {
  private service = inject(ProductService);
  private route = inject(ActivatedRoute);

  private slug = toSignal(
    this.route.paramMap.pipe(map((p) => p.get('slug') ?? '')),
    { initialValue: '' },
  );

  protected product = computed(() => this.service.bySlug(this.slug()));
  protected related = computed(() => this.service.related(this.slug()));

  // Se reinician solos al cambiar de producto
  protected activeImage = linkedSignal(() => { this.slug(); return 0; });
  protected colorIdx = linkedSignal(() => { this.slug(); return 0; });
  protected size = linkedSignal<string | null>(() => { this.slug(); return null; });

  protected added = signal(false);

  protected prev(): void {
    const n = this.product()?.gallery.length ?? 0;
    if (n) this.activeImage.update((i) => (i - 1 + n) % n);
  }

  protected next(): void {
    const n = this.product()?.gallery.length ?? 0;
    if (n) this.activeImage.update((i) => (i + 1) % n);
  }

  protected addToBag(): void {
    // Aquí se conectará el carrito más adelante
    this.added.set(true);
  }
}
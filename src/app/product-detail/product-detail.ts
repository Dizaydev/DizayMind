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
  private readonly service = inject(ProductService);
  private readonly route = inject(ActivatedRoute);
  protected readonly loading = this.service.loading;

  private slug = toSignal(
    this.route.paramMap.pipe(map((p) => p.get('slug') ?? '')),
    { initialValue: '' },
  );

  protected product = computed(
    () => this.service.products().find((product) => product.slug === this.slug()),
  );
  protected related = computed(
    () => this.service.products().filter((product) => product.slug !== this.slug()),
  );
  protected selectedVariant = computed(
    () => this.product()?.variants[this.colorIdx()] ?? null,
  );
  protected images = computed(() => {
    const variant = this.selectedVariant();
    return variant?.images?.length ? variant.images : this.product()?.gallery ?? [];
  });
  protected availableSizes = computed(
    () => this.selectedVariant()?.sizes.filter((entry) => entry.stock > 0) ?? [],
  );
  protected selectedSizeAvailable = computed(
    () => this.availableSizes().some((entry) => entry.size === this.size()),
  );

  // Se reinician solos al cambiar de producto
  protected colorIdx = linkedSignal(() => { this.slug(); return 0; });
  protected activeImage = linkedSignal(() => { this.slug(); this.colorIdx(); return 0; });
  protected size = linkedSignal<string | null>(() => { this.slug(); this.colorIdx(); return null; });

  protected added = signal(false);

  constructor() {
    this.service.loadProducts().subscribe();
  }

  protected selectVariant(index: number): void {
    this.colorIdx.set(index);
    this.added.set(false);
  }

  protected prev(): void {
    const n = this.images().length;
    if (n) this.activeImage.update((i) => (i - 1 + n) % n);
  }

  protected next(): void {
    const n = this.images().length;
    if (n) this.activeImage.update((i) => (i + 1) % n);
  }

  protected addToBag(): void {
    if (!this.selectedSizeAvailable()) return;
    // Aquí se conectará el carrito más adelante
    this.added.set(true);
  }
}

import { Component, computed, inject } from '@angular/core';
import { ProductService } from '../products/products.service';
import { Product } from '../products/products.model';
import { ProductCard } from '../product-card/product-card';

@Component({
  selector: 'app-drops',
  imports: [ProductCard],
  templateUrl: './drops.html',
  styleUrl: './drops.css'
})
export class Drops {
  private readonly productService = inject(ProductService);
  protected readonly loading = this.productService.loading;
  protected readonly grupos = computed(() => this.agrupar());

  constructor() {
    this.productService.loadProducts().subscribe();
  }

  private agrupar() {
    const mapa = new Map<string, Product[]>();
    for (const p of this.productService.products()) {
      mapa.set(p.drop, [...(mapa.get(p.drop) ?? []), p]);
    }
    return [...mapa].map(([nombre, productos]) => ({ nombre, productos }));
  }
}

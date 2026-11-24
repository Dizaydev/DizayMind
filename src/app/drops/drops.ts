import { Component, inject } from '@angular/core';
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
  private productService = inject(ProductService);
  grupos = this.agrupar();

  private agrupar() {
    const mapa = new Map<string, Product[]>();
    for (const p of this.productService.all()) {
      mapa.set(p.drop, [...(mapa.get(p.drop) ?? []), p]);
    }
    return [...mapa].map(([nombre, productos]) => ({ nombre, productos }));
  }
}
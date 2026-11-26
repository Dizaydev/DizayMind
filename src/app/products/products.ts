import { Component, computed, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { ProductService } from './products.service';
import { ProductCard } from '../product-card/product-card';

@Component({
  selector: 'app-products',
  imports: [RouterLink, ProductCard],
  templateUrl: './products.html',
  styleUrl: './products.css'
})
export class Products {
  private route = inject(ActivatedRoute);
  private productService = inject(ProductService);
  protected readonly loading = this.productService.loading;

  categorias = [
    { nombre: 'Playeras',   slug: 'playeras' },
    { nombre: 'Sudaderas',  slug: 'sudaderas' },
    { nombre: 'Pantalones', slug: 'pantalones' },
  ];

  categoriaActiva = toSignal(
    this.route.paramMap.pipe(map(p => p.get('categoria'))),
    { initialValue: null }
  );

  constructor() {
    this.productService.loadProducts().subscribe();
  }

  productos = computed(() => {
    const cat = this.categoriaActiva();
    const todos = this.productService.products();
    return cat ? todos.filter(p => p.category.toLowerCase() === cat.toLowerCase()) : todos;
  });
}

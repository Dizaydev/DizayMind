import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { InventoryService } from '../inventory.service';
import { Product } from '../../products/products.model';

@Component({
  selector: 'app-inventory-list',
  imports: [RouterLink],
  templateUrl: './inventory-list.html',
  styleUrl: './inventory-list.css',
})
export class InventoryList {
  protected readonly inventory = inject(InventoryService);
  protected readonly search = signal('');
  protected readonly category = signal('');
  protected readonly categories = computed(() =>
    [...new Set(this.inventory.products().map((product) => product.category))]
      .sort((a, b) => a.localeCompare(b)),
  );
  protected readonly filteredProducts = computed(() => {
    const search = this.search().trim().toLocaleLowerCase();
    const category = this.category().toLocaleLowerCase();
    return this.inventory.products().filter((product) => {
      const matchesSearch = !search
        || product.name.toLocaleLowerCase().includes(search)
        || product.slug.toLocaleLowerCase().includes(search);
      const matchesCategory = !category || product.category.toLocaleLowerCase() === category;
      return matchesSearch && matchesCategory;
    });
  });

  constructor() {
    this.inventory.loadProducts().subscribe({ error: () => undefined });
  }

  protected totalStock(product: Product): number {
    return product.variants.reduce(
      (total, variant) => total + variant.sizes.reduce((sum, entry) => sum + entry.stock, 0),
      0,
    );
  }

  protected deleteProduct(product: Product): void {
    const confirmed = globalThis.confirm(`¿Eliminar "${product.name}" (${product.slug})?`);
    if (!confirmed) return;
    this.inventory.delete(product.slug).subscribe({ error: () => undefined });
  }
}

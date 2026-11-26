import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { catchError, finalize, Observable, tap, throwError } from 'rxjs';
import { API_BASE_URL } from '../api.config';
import { Product } from '../products/products.model';
import { ProductService } from '../products/products.service';

@Injectable({ providedIn: 'root' })
export class InventoryService {
  private readonly http = inject(HttpClient);
  private readonly base = inject(API_BASE_URL);
  private readonly publicProducts = inject(ProductService);

  readonly products = signal<Product[]>([]);
  readonly loading = signal(false);
  readonly error = signal('');

  loadProducts(): Observable<Product[]> {
    this.loading.set(true);
    this.error.set('');

    return this.http
      .get<Product[]>(`${this.base}/admin/products`, { withCredentials: true })
      .pipe(
        tap((products) => this.products.set(products)),
        catchError((error) => {
          this.error.set(error.error?.error || 'No fue posible cargar el inventario.');
          return throwError(() => error);
        }),
        finalize(() => this.loading.set(false)),
      );
  }

  create(product: Product): Observable<Product> {
    return this.http
      .post<Product>(`${this.base}/products`, product, { withCredentials: true })
      .pipe(tap((created) => {
        this.products.update((products) => [...products, created]);
        this.refreshPublicCatalog();
      }));
  }

  update(slug: string, product: Product): Observable<Product> {
    return this.http
      .put<Product>(`${this.base}/products/${encodeURIComponent(slug)}`, product, {
        withCredentials: true,
      })
      .pipe(tap((updated) => {
        this.products.update((products) =>
          products.map((item) => item.slug === slug ? updated : item),
        );
        this.refreshPublicCatalog();
      }));
  }

  delete(slug: string): Observable<void> {
    return this.http
      .delete<void>(`${this.base}/products/${encodeURIComponent(slug)}`, {
        withCredentials: true,
      })
      .pipe(catchError((error) => {
        this.error.set(error.error?.error || 'No se pudo eliminar el producto.');
        return throwError(() => error);
      }))
      .pipe(tap(() => {
        this.products.update((products) => products.filter((item) => item.slug !== slug));
        this.refreshPublicCatalog();
      }));
  }

  private refreshPublicCatalog(): void {
    this.publicProducts.loadProducts().subscribe();
  }
}

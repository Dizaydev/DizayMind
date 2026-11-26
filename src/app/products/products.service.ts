import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { catchError, finalize, Observable, of, tap } from 'rxjs';
import { API_BASE_URL } from '../api.config';
import { Product } from './products.model';

@Injectable({ providedIn: 'root' })
export class ProductService {
  private readonly http = inject(HttpClient);
  private readonly base = inject(API_BASE_URL);

  readonly products = signal<Product[]>([]);
  readonly loading = signal(false);
  readonly error = signal('');

  loadProducts(): Observable<Product[]> {
    this.loading.set(true);
    this.error.set('');

    return this.http.get<Product[]>(`${this.base}/products`).pipe(
      tap((products) => this.products.set(products)),
      catchError(() => {
        this.error.set('No fue posible cargar los productos.');
        this.products.set([]);
        return of([]);
      }),
      finalize(() => this.loading.set(false)),
    );
  }
}

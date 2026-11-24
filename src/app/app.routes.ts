import { Routes } from '@angular/router';
import { Home } from './home/home';
import { Products } from './products/products';
import { ProductDetail } from './product-detail/product-detail';
import { Drops } from './drops/drops';

export const routes: Routes = [
  { path: '', component: Home },
  { path: 'catalogo', component: Products },
  { path: 'catalogo/:categoria', component: Products },
  { path: 'producto/:slug', component: ProductDetail },
  { path: 'drops', component: Drops },
  { path: '**', redirectTo: '' },
];
import { Routes } from '@angular/router';
import { Home } from './home/home';
import { Products } from './products/products';
import { ProductDetail } from './product-detail/product-detail';
import { Drops } from './drops/drops';
import { Login } from './auth/login/login';
import { Register } from './auth/register/register';

export const routes: Routes = [
  { path: '', component: Home },
  { path: 'catalogo', component: Products },
  { path: 'catalogo/:categoria', component: Products },
  { path: 'producto/:slug', component: ProductDetail },
  { path: 'drops', component: Drops },
  { path: 'iniciar-sesion', component: Login },
  { path: 'registro', component: Register },
  { path: '**', redirectTo: '' },
];

import { Routes } from '@angular/router';
import { Home } from './home/home';
import { Products } from './products/products';
import { ProductDetail } from './product-detail/product-detail';
import { Drops } from './drops/drops';
import { Login } from './auth/login/login';
import { Register } from './auth/register/register';
import { AdminLayout } from './admin/admin-layout/admin-layout';
import { InventoryList } from './admin/inventory-list/inventory-list';
import { InventoryForm } from './admin/inventory-form/inventory-form';
import { adminGuard } from './admin/admin.guard';

export const routes: Routes = [
  { path: '', component: Home },
  { path: 'catalogo', component: Products },
  { path: 'catalogo/:categoria', component: Products },
  { path: 'producto/:slug', component: ProductDetail },
  { path: 'drops', component: Drops },
  { path: 'iniciar-sesion', component: Login },
  { path: 'registro', component: Register },
  {
    path: 'admin',
    component: AdminLayout,
    canActivate: [adminGuard],
    canActivateChild: [adminGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'inventario' },
      { path: 'inventario', component: InventoryList },
      { path: 'inventario/nuevo', component: InventoryForm },
      { path: 'inventario/:slug/editar', component: InventoryForm },
    ],
  },
  { path: '**', redirectTo: '' },
];

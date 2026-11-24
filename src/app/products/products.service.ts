import { Injectable } from '@angular/core';
import { Product } from './products.model';

const PRODUCTS: Product[] = [
  {
    slug: 'playera-gris-claro',
    drop: 'Drop 01',
    name: 'Playera boxy lavada',
    price: 549,
    category: 'Playeras',
    description: 'Playera oversize con lavado vintage y estampado Dizay Mind.',
    details: ['Corte oversize', 'Cuello redondo', 'Estampado Dizay Mind'],
    materials: 'Material y cuidado: lavar del revés con agua fría.',
    variants: [{ color: 'Gris claro', hex: '#cfcfcf' }],
    sizes: ['CH', 'M', 'G', 'XG'],
    gallery: ['/products/playera-gris-claro.webp'],
  },
  {
    slug: 'playera-gris-oscuro',
    drop: 'Drop 01',
    name: 'Playera boxy lavada',
    price: 549,
    category: 'Playeras',
    description: 'Playera oversize con lavado vintage y estampado Dizay Mind.',
    details: ['Corte oversize', 'Cuello redondo', 'Estampado Dizay Mind'],
    materials: 'Material y cuidado: lavar del revés con agua fría.',
    variants: [{ color: 'Gris oscuro', hex: '#4a4a4a' }],
    sizes: ['CH', 'M', 'G', 'XG'],
    gallery: ['/products/playera-gris-oscuro.webp'],
  },
  {
    slug: 'sudadera-gris-rosa',
    drop: 'Drop 01',
    name: 'Sudadera zip con pelo',
    price: 999,
    category: 'Sudaderas',
    description: 'Sudadera con cierre y capucha con borde de pelo.',
    details: ['Cierre frontal', 'Capucha con borde de pelo', 'Bolsillo canguro'],
    materials: 'Material y cuidado: lavar del revés con agua fría.',
    variants: [{ color: 'Gris y rosa', hex: '#cfcfcf' }],
    sizes: ['CH', 'M', 'G', 'XG'],
    gallery: ['/products/sudadera-gris-rosa.webp'],
  },
  {
    slug: 'sudadera-gris-oscuro-rojo',
    drop: 'Drop 01',
    name: 'Sudadera zip con pelo',
    price: 999,
    category: 'Sudaderas',
    description: 'Sudadera con cierre y capucha con borde de pelo.',
    details: ['Cierre frontal', 'Capucha con borde de pelo', 'Bolsillo canguro'],
    materials: 'Material y cuidado: lavar del revés con agua fría.',
    variants: [{ color: 'Gris oscuro y rojo', hex: '#4a4a4a' }],
    sizes: ['CH', 'M', 'G', 'XG'],
    gallery: ['/products/sudadera-gris-oscuro-rojo.webp'],
  },
  {
    slug: 'pantalon-negro-rosa',
    drop: 'Drop 01',
    name: 'Pantalón baggy con franjas',
    price: 899,
    category: 'Pantalones',
    description: 'Pantalón baggy de mezclilla con franjas laterales.',
    details: ['Corte baggy', 'Franjas laterales', 'Costura en rodillas'],
    materials: 'Material y cuidado: lavar del revés con agua fría.',
    variants: [{ color: 'Negro', hex: '#1a1a1a' }],
    sizes: ['CH', 'M', 'G', 'XG'],
    gallery: ['/products/pantalon-negro-rosa.webp'],
  },
  {
    slug: 'pantalon-gris-rosa',
    drop: 'Drop 01',
    name: 'Pantalón baggy con franjas',
    price: 899,
    category: 'Pantalones',
    description: 'Pantalón baggy de mezclilla con franjas laterales.',
    details: ['Corte baggy', 'Franjas laterales', 'Costura en rodillas'],
    materials: 'Material y cuidado: lavar del revés con agua fría.',
    variants: [{ color: 'Gris', hex: '#bdbdbd' }],
    sizes: ['CH', 'M', 'G', 'XG'],
    gallery: ['/products/pantalon-gris-rosa.webp'],
  },
];

@Injectable({ providedIn: 'root' })
export class ProductService {
  all(): Product[] {
    return PRODUCTS;
  }

  bySlug(slug: string): Product | undefined {
    return PRODUCTS.find((p) => p.slug === slug);
  }

  related(slug: string): Product[] {
    return PRODUCTS.filter((p) => p.slug !== slug);
  }
}
export interface Variant {
  color: string;
  hex: string;
}

export interface Product {
  slug: string;
  name: string;
  price: number;
  category: string;
  description: string;
  details: string[];
  materials: string;
  variants: Variant[];
  sizes: string[];
  gallery: string[];
  drop: string;
}
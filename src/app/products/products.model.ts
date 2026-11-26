export interface Variant {
  color: string;
  hex: string;
  images?: string[];
  sizes: SizeStock[];
}

export interface SizeStock {
  size: string;
  stock: number;
}

export interface Product {
  _id?: string;
  slug: string;
  name: string;
  price: number;
  category: string;
  description: string;
  details: string[];
  materials: string;
  variants: Variant[];
  gallery: string[];
  drop: string;
  active: boolean;
  createdAt?: string;
  updatedAt?: string;
}

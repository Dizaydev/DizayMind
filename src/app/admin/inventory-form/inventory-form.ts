import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Product, Variant } from '../../products/products.model';
import { InventoryService } from '../inventory.service';

interface SizeDraft {
  size: string;
  stock: number | null;
}

interface VariantDraft {
  color: string;
  hex: string;
  imagesText: string;
  sizes: SizeDraft[];
}

@Component({
  selector: 'app-inventory-form',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './inventory-form.html',
  styleUrl: './inventory-form.css',
})
export class InventoryForm {
  private readonly formBuilder = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly inventory = inject(InventoryService);
  private readonly originalSlug = this.route.snapshot.paramMap.get('slug');

  protected readonly editing = signal(!!this.originalSlug);
  protected readonly loading = signal(!!this.originalSlug);
  protected readonly saving = signal(false);
  protected readonly errorMessage = signal('');
  protected readonly variantErrors = signal<string[]>([]);
  protected readonly variants = signal<VariantDraft[]>([this.newVariant()]);
  protected readonly form = this.formBuilder.nonNullable.group({
    slug: ['', [Validators.required, Validators.pattern(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)]],
    name: ['', [Validators.required, Validators.maxLength(160)]],
    price: [0, [Validators.required, Validators.min(0)]],
    category: ['', [Validators.required, Validators.maxLength(80)]],
    description: ['', [Validators.required, Validators.maxLength(3000)]],
    details: [''],
    materials: ['', [Validators.required]],
    gallery: [''],
    drop: ['', [Validators.required, Validators.maxLength(100)]],
    active: [true],
  });

  constructor() {
    if (!this.originalSlug) return;

    this.inventory.loadProducts().subscribe({
      next: (products) => {
        const product = products.find((item) => item.slug === this.originalSlug);
        if (!product) {
          this.errorMessage.set('No se encontró el producto que quieres editar.');
          this.loading.set(false);
          return;
        }
        this.fillForm(product);
        this.loading.set(false);
      },
      error: () => {
        this.errorMessage.set('No se pudo cargar el producto para editar.');
        this.loading.set(false);
      },
    });
  }

  protected addVariant(): void {
    this.variants.update((variants) => [...variants, this.newVariant()]);
  }

  protected removeVariant(index: number): void {
    this.variants.update((variants) => variants.filter((_, i) => i !== index));
  }

  protected updateVariant(
    index: number,
    field: 'color' | 'hex' | 'imagesText',
    value: string,
  ): void {
    this.variants.update((variants) => variants.map((variant, i) =>
      i === index ? { ...variant, [field]: value } : variant,
    ));
  }

  protected addSize(variantIndex: number): void {
    this.variants.update((variants) => variants.map((variant, i) =>
      i === variantIndex
        ? { ...variant, sizes: [...variant.sizes, { size: '', stock: 0 }] }
        : variant,
    ));
  }

  protected removeSize(variantIndex: number, sizeIndex: number): void {
    this.variants.update((variants) => variants.map((variant, i) =>
      i === variantIndex
        ? { ...variant, sizes: variant.sizes.filter((_, j) => j !== sizeIndex) }
        : variant,
    ));
  }

  protected updateSizeName(variantIndex: number, sizeIndex: number, size: string): void {
    this.variants.update((variants) => variants.map((variant, i) =>
      i === variantIndex
        ? {
            ...variant,
            sizes: variant.sizes.map((entry, j) => j === sizeIndex ? { ...entry, size } : entry),
          }
        : variant,
    ));
  }

  protected updateStock(variantIndex: number, sizeIndex: number, stock: number): void {
    this.variants.update((variants) => variants.map((variant, i) =>
      i === variantIndex
        ? {
            ...variant,
            sizes: variant.sizes.map((entry, j) =>
              j === sizeIndex ? { ...entry, stock: Number.isNaN(stock) ? null : stock } : entry,
            ),
          }
        : variant,
    ));
  }

  protected save(): void {
    this.errorMessage.set('');
    this.variantErrors.set([]);
    this.form.markAllAsTouched();

    const variantErrors = this.validateVariants();
    this.variantErrors.set(variantErrors);
    if (this.form.invalid || variantErrors.length) return;

    const values = this.form.getRawValue();
    const product: Product = {
      ...values,
      slug: values.slug.trim().toLowerCase(),
      name: values.name.trim(),
      category: values.category.trim(),
      description: values.description.trim(),
      details: this.splitLines(values.details),
      materials: values.materials.trim(),
      gallery: this.splitLines(values.gallery),
      drop: values.drop.trim(),
      variants: this.toVariants(),
    };

    this.saving.set(true);
    const request = this.originalSlug
      ? this.inventory.update(this.originalSlug, product)
      : this.inventory.create(product);

    request.subscribe({
      next: () => this.router.navigateByUrl('/admin/inventario'),
      error: (error: HttpErrorResponse) => {
        this.errorMessage.set(error.error?.details || error.error?.error || 'No se pudo guardar el producto.');
        this.saving.set(false);
      },
      complete: () => this.saving.set(false),
    });
  }

  private fillForm(product: Product): void {
    this.form.setValue({
      slug: product.slug,
      name: product.name,
      price: product.price,
      category: product.category,
      description: product.description,
      details: product.details.join('\n'),
      materials: product.materials,
      gallery: product.gallery.join('\n'),
      drop: product.drop,
      active: product.active,
    });
    this.variants.set(product.variants.map((variant) => ({
      color: variant.color,
      hex: variant.hex,
      imagesText: (variant.images ?? []).join('\n'),
      sizes: variant.sizes.map((entry) => ({ size: entry.size, stock: entry.stock })),
    })));
  }

  private validateVariants(): string[] {
    const errors: string[] = [];
    const variants = this.variants();
    if (!variants.length) errors.push('Agrega al menos un color/variante.');

    variants.forEach((variant, variantIndex) => {
      const label = `Color ${variantIndex + 1}`;
      if (!variant.color.trim()) errors.push(`${label}: el nombre del color es obligatorio.`);
      if (!/^#[0-9a-f]{6}$/i.test(variant.hex.trim())) {
        errors.push(`${label}: usa un color hexadecimal válido, por ejemplo #ff8bc2.`);
      }

      const seen = new Set<string>();
      variant.sizes.forEach((entry, sizeIndex) => {
        const size = entry.size.trim();
        if (!size) errors.push(`${label}, talla ${sizeIndex + 1}: escribe el nombre de la talla.`);
        const normalized = size.toLocaleLowerCase();
        if (size && seen.has(normalized)) {
          errors.push(`${label}: la talla "${size}" está repetida.`);
        }
        seen.add(normalized);
        if (!Number.isInteger(entry.stock) || (entry.stock ?? -1) < 0) {
          errors.push(`${label}, talla ${size || sizeIndex + 1}: el stock debe ser entero y no negativo.`);
        }
      });
    });

    return errors;
  }

  private toVariants(): Variant[] {
    return this.variants().map((variant) => {
      const images = this.splitLines(variant.imagesText);
      return {
        color: variant.color.trim(),
        hex: variant.hex.trim(),
        ...(images.length ? { images } : {}),
        sizes: variant.sizes.map((entry) => ({
          size: entry.size.trim(),
          stock: entry.stock as number,
        })),
      };
    });
  }

  private splitLines(value: string): string[] {
    return value.split(/\r?\n/).map((entry) => entry.trim()).filter(Boolean);
  }

  private newVariant(): VariantDraft {
    return {
      color: '',
      hex: '#000000',
      imagesText: '',
      sizes: [{ size: 'M', stock: 0 }],
    };
  }
}

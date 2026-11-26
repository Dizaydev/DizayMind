import { RenderMode, ServerRoute } from '@angular/ssr';

export const serverRoutes: ServerRoute[] = [
  // El contenido del catálogo cambia en MongoDB; se renderiza por petición, no en build.
  { path: '', renderMode: RenderMode.Server },
  { path: 'catalogo', renderMode: RenderMode.Server },
  { path: 'catalogo/:categoria', renderMode: RenderMode.Server },
  { path: 'producto/:slug', renderMode: RenderMode.Server },
  { path: 'drops', renderMode: RenderMode.Server },

  // Auth y administración nunca se incluyen en HTML renderizado por el servidor.
  { path: 'iniciar-sesion', renderMode: RenderMode.Client },
  { path: 'registro', renderMode: RenderMode.Client },
  {
    path: 'admin/**',
    renderMode: RenderMode.Client,
    headers: { 'X-Robots-Tag': 'noindex, nofollow, noarchive' },
  },

  // No hay páginas estáticas que prerenderizar; el resto es SSR.
  { path: '**', renderMode: RenderMode.Server },
];

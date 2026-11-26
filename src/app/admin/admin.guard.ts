import { isPlatformBrowser } from '@angular/common';
import { inject, PLATFORM_ID } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, map, of } from 'rxjs';
import { AuthService } from '../auth/auth.service';

export const adminGuard: CanActivateFn = () => {
  const isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  const router = inject(Router);

  // La ruta SSR está configurada como Client; este fallback evita consultar sesión desde el servidor.
  if (!isBrowser) return true;

  const auth = inject(AuthService);
  return auth.loadSession().pipe(
    map((user) => {
      if (!user) return router.createUrlTree(['/iniciar-sesion']);
      if (user.role !== 'admin') return router.createUrlTree(['/']);
      return true;
    }),
    catchError(() => of(router.createUrlTree(['/iniciar-sesion']))),
  );
};

import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, withInMemoryScrolling } from '@angular/router';
import { routes } from './app.routes';
import { provideClientHydration } from '@angular/platform-browser';
import { provideHttpClient, withFetch } from '@angular/common/http';
import { API_BASE_URL, API_BASE_URL_VALUE } from './api.config';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withInMemoryScrolling()),
    provideClientHydration(),
    provideHttpClient(withFetch()),
    { provide: API_BASE_URL, useValue: API_BASE_URL_VALUE },
  ]
};

provideRouter(
  routes,
  withInMemoryScrolling({ scrollPositionRestoration: 'top', anchorScrolling: 'enabled' })
)

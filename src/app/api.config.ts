import { InjectionToken } from '@angular/core';

// Centraliza el prefijo para que todos los servicios usen la misma API.
export const API_BASE_URL = new InjectionToken<string>('API_BASE_URL');
export const API_BASE_URL_VALUE = 'http://localhost:3000/api';

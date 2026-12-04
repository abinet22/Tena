import { Category, Generic, Manufacturer, Product, Unit } from '../types/pharmacy';
import { buildAuthHeaders, getAuthToken } from './authSession';

async function syncRequest(url: string, method: 'POST' | 'PUT' | 'DELETE', body?: unknown): Promise<void> {
  if (!getAuthToken()) return;
  try {
    await fetch(url, {
      method,
      headers: buildAuthHeaders({
        'Content-Type': 'application/json',
        Accept: 'application/json',
      }),
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    // Keep client localStorage flow resilient if network call fails
  }
}

export function syncCreateCategory(cat: Category): void {
  void syncRequest('/api/categories', 'POST', cat);
}

export function syncUpdateCategory(cat: Category): void {
  void syncRequest(`/api/categories/${encodeURIComponent(cat.id)}`, 'PUT', cat);
}

export function syncDeleteCategory(id: string): void {
  void syncRequest(`/api/categories/${encodeURIComponent(id)}`, 'DELETE');
}

export function syncCreateGeneric(gen: Generic): void {
  void syncRequest('/api/generics', 'POST', gen);
}

export function syncUpdateGeneric(gen: Generic): void {
  void syncRequest(`/api/generics/${encodeURIComponent(gen.id)}`, 'PUT', gen);
}

export function syncDeleteGeneric(id: string): void {
  void syncRequest(`/api/generics/${encodeURIComponent(id)}`, 'DELETE');
}

export function syncCreateProduct(prod: Product): void {
  void syncRequest('/api/products', 'POST', prod);
}

export function syncUpdateProduct(prod: Product): void {
  void syncRequest(`/api/products/${encodeURIComponent(prod.id)}`, 'PUT', prod);
}

export function syncDeleteProduct(id: string): void {
  void syncRequest(`/api/products/${encodeURIComponent(id)}`, 'DELETE');
}

export function syncCreateUnit(unit: Unit): void {
  void syncRequest('/api/units', 'POST', unit);
}

export function syncDeleteUnit(id: string): void {
  void syncRequest(`/api/units/${encodeURIComponent(id)}`, 'DELETE');
}

export function syncCreateManufacturer(mfr: Manufacturer): void {
  void syncRequest('/api/manufacturers', 'POST', mfr);
}

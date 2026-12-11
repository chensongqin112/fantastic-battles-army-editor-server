import { type Catalog } from '@fb/shared';

export function catalogApiUrl(apiBase?: string): string {
    const base = apiBase ?? import.meta.env.VITE_API_URL;
    if (typeof base !== 'string' || base === '') {
        return '/api/catalog';
    }
    return `${new URL(base).origin}/api/catalog`;
}

export async function loadCatalog(
    fetchFn: typeof fetch = fetch,
    apiBase?: string,
): Promise<Catalog> {
    const response = await fetchFn(catalogApiUrl(apiBase));
    if (!response.ok) {
        throw new Error(`Failed to load catalog (${response.status})`);
    }
    return (await response.json()) as Catalog;
}
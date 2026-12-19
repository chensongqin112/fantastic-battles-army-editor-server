import { catalogContext, type Catalog, type CatalogContext } from '@fb/shared';
import { create } from 'zustand';
import { loadCatalog } from '../catalog.ts';

export type CatalogStatus = 'idle' | 'loading' | 'ready' | 'error';

interface CatalogStore {
    status: CatalogStatus;
    catalog: Catalog | null;
    ctx: CatalogContext | null;
    ensureLoaded: () => Promise<void>;
}

let catalogLoad: Promise<void> | null = null;

export const useCatalogStore = create<CatalogStore>((set, get) => ({
    status: 'idle',
    catalog: null,
    ctx: null,
    ensureLoaded: () => {
        if (get().status === 'ready') return Promise.resolve();
        if (catalogLoad) return catalogLoad;
        catalogLoad = (async () => {
            set({ status: 'loading' });
            try {
                const catalog = await loadCatalog();
                const ctx = catalogContext(catalog);
                set({ status: 'ready', catalog, ctx });
            } catch {
                set({ status: 'error', catalog: null, ctx: null });
            } finally {
                catalogLoad = null;
            }
        })();
        return catalogLoad;
    },
}));

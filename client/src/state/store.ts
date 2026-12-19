import { createEmptyArmy, newEntryId, resolveArmy } from '@fb/shared';
import type { ArmyDocument, ArmyEntry, Catalog, EntryKind, ResolvedArmy } from '@fb/shared';
import { create } from 'zustand';
import { armyFromLocation, loadStoredArmy, saveStoredArmy } from './codec.ts';
import { useCatalogStore } from './catalog-store.ts';

interface ArmyStore {
    army: ArmyDocument | null;
    loadInitialArmy: (catalog: Catalog) => void;
    setArmy: (army: ArmyDocument) => void;
    patchArmy: (patch: Partial<ArmyDocument>) => void;
    addEntry: (kind: EntryKind) => void;
    updateEntry: (id: string, patch: Partial<ArmyEntry>) => void;
    removeEntry: (id: string) => void;
    resetArmy: () => void;
}

function persist(army: ArmyDocument): ArmyDocument {
    saveStoredArmy(army);
    return army;
}

function defaultProfile(kind: EntryKind): Pick<ArmyEntry, 'profileId' | 'name' | 'companyCount'> {
    if (kind === 'character') {
        return { profileId: 'captain', name: 'Captain', companyCount: 1 };
    }
    return { profileId: 'formed-company', name: 'Formed company', companyCount: 1 };
}

function armyForCatalog(catalog: Catalog): ArmyDocument {
    if (typeof window !== 'undefined') {
        const query = window.location.hash.split('?')[1];
        const fromUrl = query ? armyFromLocation(query) : null;
        if (fromUrl) return fromUrl;
    }
    return loadStoredArmy() ?? createEmptyArmy(catalog);
}

export const useArmyStore = create<ArmyStore>((set) => ({
    army: null,
    loadInitialArmy: (catalog) =>
        set((state) => (state.army ? state : { army: armyForCatalog(catalog) })),
    setArmy: (army) => set({ army: persist(army) }),
    patchArmy: (patch) =>
        set((state) => {
            if (!state.army) return state;
            return { army: persist({ ...state.army, ...patch }) };
        }),
    addEntry: (kind) =>
        set((state) => {
            if (!state.army) return state;
            const defaults = defaultProfile(kind);
            const entry: ArmyEntry = {
                id: newEntryId(),
                kind,
                traitIds: [],
                relicId: null,
                spells: [],
                ...defaults,
            };
            return { army: persist({ ...state.army, entries: [...state.army.entries, entry] }) };
        }),
    updateEntry: (id, patch) =>
        set((state) => {
            if (!state.army) return state;
            return {
                army: persist({
                    ...state.army,
                    entries: state.army.entries.map((entry) => (entry.id === id ? { ...entry, ...patch } : entry)),
                }),
            };
        }),
    removeEntry: (id) =>
        set((state) => {
            if (!state.army) return state;
            return {
                army: persist({
                    ...state.army,
                    entries: state.army.entries.filter((entry) => entry.id !== id),
                }),
            };
        }),
    resetArmy: () =>
        set(() => {
            const catalog = useCatalogStore.getState().catalog;
            if (!catalog) return {};
            return { army: persist(createEmptyArmy(catalog)) };
        }),
}));

export function useResolvedArmy(): ResolvedArmy | null {
    const army = useArmyStore((s) => s.army);
    const catalog = useCatalogStore((s) => s.catalog);
    if (!army || !catalog) return null;
    return resolveArmy(army, catalog);
}

export function catalogLabel(): string {
    const catalog = useCatalogStore.getState().catalog;
    return catalog ? `Fantastic Battles ${catalog.version}` : 'Fantastic Battles';
}

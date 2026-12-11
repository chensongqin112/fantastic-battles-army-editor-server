import { createEmptyArmy, newEntryId, resolveArmy } from '@fb/shared';
import type { ArmyDocument, ArmyEntry, EntryKind, ResolvedArmy } from '@fb/shared';
import { create } from 'zustand';
import { armyFromLocation, loadStoredArmy, saveStoredArmy } from './codec.ts';
import { useCatalogStore } from './catalogStore.ts';

interface ArmyStore {
    army: ArmyDocument;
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

export function placeholderArmy(): ArmyDocument {
    return {
        schemaVersion: 1,
        name: 'New army',
        catalogVersion: '',
        pointsLimit: 500,
        racialTropeId: null,
        strategyIds: [],
        entries: [],
    };
}

export function needsDefaultArmy(army: ArmyDocument): boolean {
    return army.entries.length === 0 && army.catalogVersion === '';
}

function initialArmy(): ArmyDocument {
    if (typeof window !== 'undefined') {
        const query = window.location.hash.split('?')[1];
        const fromUrl = query ? armyFromLocation(query) : null;
        if (fromUrl) return fromUrl;
    }
    const stored = loadStoredArmy();
    if (stored) return stored;
    return placeholderArmy();
}

export function hydrateArmyWithCatalog(catalog: Parameters<typeof createEmptyArmy>[0]): void {
    const army = useArmyStore.getState().army;
    if (!needsDefaultArmy(army)) {
        return;
    }
    useArmyStore.setState({ army: createEmptyArmy(catalog) });
}

export const useArmyStore = create<ArmyStore>((set) => ({
    army: initialArmy(),
    setArmy: (army) => set({ army: persist(army) }),
    patchArmy: (patch) => set((state) => ({ army: persist({ ...state.army, ...patch }) })),
    addEntry: (kind) =>
        set((state) => {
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
        set((state) => ({
            army: persist({
                ...state.army,
                entries: state.army.entries.map((entry) => (entry.id === id ? { ...entry, ...patch } : entry)),
            }),
        })),
    removeEntry: (id) =>
        set((state) => ({
            army: persist({
                ...state.army,
                entries: state.army.entries.filter((entry) => entry.id !== id),
            }),
        })),
    resetArmy: () =>
        set(() => {
            const catalog = useCatalogStore.getState().catalog;
            const army = catalog ? createEmptyArmy(catalog) : placeholderArmy();
            return { army: persist(army) };
        }),
}));

const emptyResolved = (army: ArmyDocument): ResolvedArmy => ({
    army,
    entries: [],
    strategyPoints: 0,
    totalPoints: 0,
    companyCount: 0,
    breakPoint: 0,
    issues: [],
});

export function useResolvedArmy(): ResolvedArmy {
    const army = useArmyStore((s) => s.army);
    const catalog = useCatalogStore((s) => s.catalog);
    if (!catalog) {
        return emptyResolved(army);
    }
    return resolveArmy(army, catalog);
}

export function catalogLabel(): string {
    const catalog = useCatalogStore.getState().catalog;
    return catalog ? `Fantastic Battles ${catalog.version}` : 'Fantastic Battles';
}
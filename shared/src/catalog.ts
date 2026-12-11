import type { Catalog, Profile, Relic, Strategy, Trait } from './types.ts';

export interface CatalogContext {
    catalog: Catalog;
    getProfile: (id: string) => Profile | undefined;
    getTrait: (id: string) => Trait | undefined;
    getRelic: (id: string) => Relic | undefined;
    getStrategy: (id: string) => Strategy | undefined;
    racialTraitOptions: () => Trait[];
}

export function catalogContext(catalog: Catalog): CatalogContext {
    const profiles: Profile[] = [...catalog.characters, ...catalog.companies];
    const traitsById = new Map(catalog.traits.map((t) => [t.id, t]));
    const relicsById = new Map(catalog.relics.map((r) => [r.id, r]));
    const strategiesById = new Map(catalog.strategies.map((s) => [s.id, s]));
    const profilesById = new Map(profiles.map((p) => [p.id, p]));

    return {
        catalog,
        getProfile: (id) => profilesById.get(id),
        getTrait: (id) => traitsById.get(id),
        getRelic: (id) => relicsById.get(id),
        getStrategy: (id) => strategiesById.get(id),
        racialTraitOptions: () => catalog.traits.filter((t) => !t.isCharacterTrait),
    };
}
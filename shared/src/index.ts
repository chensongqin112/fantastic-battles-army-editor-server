export { catalogContext, type CatalogContext } from './catalog.ts';
export { createEmptyArmy, newEntryId, parseArmyDocument, safeParseArmyDocument } from './schema.ts';
export { effectiveTraitIds, formatPoints, formatShoot, resolveArmy, rolesFor } from './resolve.ts';
export { printReferenceRows, type PrintReferenceRow } from './print-reference.ts';
export type {
    ArmyDocument,
    ArmyEntry,
    ArmyIssue,
    Catalog,
    CharacterRole,
    EntryKind,
    Profile,
    Relic,
    ResolvedArmy,
    ResolvedEntry,
    Strategy,
    Trait,
} from './types.ts';
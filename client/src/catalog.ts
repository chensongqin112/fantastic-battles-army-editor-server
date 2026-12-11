import { catalogContext, type Catalog, type CatalogContext } from '@fb/shared';
import catalogJson from '../../server/data/catalog.json';

export const catalog = catalogJson as Catalog;

export const { getProfile, getTrait, getRelic, getStrategy, racialTraitOptions }: CatalogContext =
    catalogContext(catalog);
import { Link } from 'react-router-dom';
import { formatPoints, formatShoot, printReferenceRows } from '@fb/shared';
import { useCatalogStore } from '../state/catalog-store.ts';
import { catalogLabel, useArmyStore, useResolvedArmy } from '../state/store.ts';

export function PrintPage() {
    const army = useArmyStore((s) => s.army);
    const resolved = useResolvedArmy();
    const catalog = useCatalogStore((s) => s.catalog);
    const ctx = useCatalogStore((s) => s.ctx);

    if (!catalog || !ctx || !army || !resolved) {
        return (
            <div className="mx-auto max-w-4xl px-4 py-6">
                <Link className="rounded border border-line px-3 py-1.5 text-sm" to="/">
                    Back to editor
                </Link>
                <p className="mt-4 text-sm text-muted">Catalog is not ready yet.</p>
            </div>
        );
    }

    const reference = printReferenceRows(resolved.entries, catalog);

    return (
        <div className="mx-auto max-w-4xl px-4 py-6">
            <div className="no-print mb-4 flex gap-2">
                <Link className="rounded border border-line px-3 py-1.5 text-sm" to="/">
                    Back to editor
                </Link>
                <button type="button" className="rounded bg-ink px-3 py-1.5 text-sm text-paper" onClick={() => window.print()}>
                    Print
                </button>
            </div>

            <header className="border-b border-ink pb-3">
                <p className="text-xs uppercase tracking-[0.2em] text-brass">{catalogLabel()}</p>
                <h1 className="text-3xl">{army.name || 'Unnamed army'}</h1>
                <p className="text-sm text-muted">
                    {resolved.totalPoints} / {army.pointsLimit} points · {resolved.companyCount} companies · break point {resolved.breakPoint}
                </p>
                <p className="text-sm">Racial trope: {army.racialTropeId ? (ctx.getTrait(army.racialTropeId)?.name ?? army.racialTropeId) : 'None'}</p>
                <p className="text-sm">
                    Strategies:{' '}
                    {army.strategyIds.length === 0
                        ? 'None'
                        : army.strategyIds
                              .map((id) => {
                                  const s = ctx.getStrategy(id);
                                  return s ? `${s.name} (${s.points})` : id;
                              })
                              .join(', ')}
                    {resolved.strategyPoints ? ` · ${formatPoints(resolved.strategyPoints)}` : ''}
                </p>
            </header>

            <table className="mt-4 w-full border-collapse text-sm">
                <thead>
                    <tr className="border-b border-ink text-left">
                        <th className="py-1">Unit</th>
                        <th>Res</th>
                        <th>Mov</th>
                        <th>Mel</th>
                        <th>Sht</th>
                        <th>Def</th>
                        <th>Com</th>
                        <th>#</th>
                        <th className="text-right">Pts</th>
                    </tr>
                </thead>
                <tbody>
                    {resolved.entries.map((item) => (
                        <tr key={item.entry.id} className="border-b border-line align-top">
                            <td className="py-2 pr-3">
                                <div className="font-medium">{item.entry.name || item.profile.name}</div>
                                <div className="text-xs text-muted">{item.profile.name}</div>
                                <div className="text-xs">
                                    {item.traitIds
                                        .map((id) => ctx.getTrait(id)?.name)
                                        .filter(Boolean)
                                        .join(', ') || 'No traits'}
                                    {item.entry.relicId ? ` · ${ctx.getRelic(item.entry.relicId)?.name}` : ''}
                                </div>
                                {item.entry.spells.some(Boolean) ? <div className="text-xs">Spells: {item.entry.spells.filter(Boolean).join(', ')}</div> : null}
                            </td>
                            <td>{item.stats.resolve}</td>
                            <td>{item.stats.move}</td>
                            <td>{item.stats.melee}</td>
                            <td>{formatShoot(item.stats)}</td>
                            <td>{item.stats.defence}</td>
                            <td>{item.stats.command}</td>
                            <td>{item.entry.companyCount}</td>
                            <td className="text-right">{item.pointsTotal}</td>
                        </tr>
                    ))}
                </tbody>
            </table>

            {reference.length > 0 ? (
                <section className="mt-6">
                    <h2 className="text-xl">Traits and magic items</h2>
                    <table className="mt-2 w-full border-collapse text-sm">
                        <thead>
                            <tr className="border-b border-ink text-left">
                                <th className="py-1 pr-3">Name</th>
                                <th className="pr-3">Type</th>
                                <th>Description</th>
                            </tr>
                        </thead>
                        <tbody>
                            {reference.map((row) => (
                                <tr key={`${row.kind}:${row.id}`} className="border-b border-line align-top break-inside-avoid">
                                    <td className="py-2 pr-3 font-medium">{row.name}</td>
                                    <td className="py-2 pr-3">{row.kind}</td>
                                    <td className="py-2">{row.description}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </section>
            ) : null}

            <p className="mt-6 text-xs text-muted">Catalog encoded from the Fantastic Battles {catalog.version} army builder. This tool is unofficial and is not a substitute for the rulebook.</p>
        </div>
    );
}
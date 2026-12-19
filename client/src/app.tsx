import { useEffect } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { useCatalogStore } from './state/catalog-store.ts';
import { useArmyStore } from './state/store.ts';
import { EditorPage } from './ui/editor-page.tsx';
import { PrintPage } from './ui/print-page.tsx';

export default function App() {
    useEffect(() => {
        void (async () => {
            await useCatalogStore.getState().ensureLoaded();
            const catalog = useCatalogStore.getState().catalog;
            if (catalog) {
                useArmyStore.getState().loadInitialArmy(catalog);
            }
        })();
    }, []);

    return (
        <HashRouter>
            <Routes>
                <Route path="/" element={<EditorPage />} />
                <Route path="/print" element={<PrintPage />} />
                <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
        </HashRouter>
    );
}
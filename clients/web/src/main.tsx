import { restoreOriginPreferences } from './data/originMigration';

// Application modules initialize language, theme and diagnostics on import.
void restoreOriginPreferences().then(() => import('./renderApp'));

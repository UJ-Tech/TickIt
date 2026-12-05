import { hydratePreferences } from './preferences';
import { hydrateProfile } from './profile';
import { registerPushDevice } from './push';
import { getSessionSnapshot, restoreSession } from './session';
import { loadSyncState, syncNow, watchSyncConnectivity } from './sync';
import { hydrateTasks } from './tasks';
import { hydrateWorkspaces } from './workspace';

/**
 * One-time app bootstrap: restore the saved session, load workspaces (making a
 * personal one for an account that has none), then pull tasks for the active
 * space. Safe to call from multiple places.
 */
let bootstrapping = null;

export function bootstrapData() {
  if (bootstrapping) return bootstrapping;

  bootstrapping = (async () => {
    await restoreSession();
    await loadSyncState();
    await hydrateWorkspaces();
    await Promise.all([
      hydrateProfile(),
      hydratePreferences(),
      hydrateTasks({ force: true }),
    ]);

    void registerPushDevice(getSessionSnapshot());
    watchSyncConnectivity();
    void syncNow();

    return true;
  })().catch(() => false);

  return bootstrapping;
}

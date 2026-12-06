import { hydrateApprovals } from './approvals';
import { hydrateBoards } from './boards';
import { watchDayRollover } from './dayRollover';
import { hydrateNotes } from './notes';
import { hydratePreferences } from './preferences';
import { hydrateProfile } from './profile';
import { registerPushDevice } from './push';
import { getSessionSnapshot, restoreSession } from './session';
import { loadSyncState, syncNow, watchSyncConnectivity } from './sync';
import { hydrateTasks } from './tasks';
import { hydrateWorkspaces } from './workspace';

/**
 * One-time app bootstrap: restore the saved session, load the workspace list,
 * then pull profile, preference, and task data. Accounts with no workspaces
 * are routed to the first-space setup screen by the root layout.
 */
let bootstrapping = null;

export function bootstrapData() {
  if (bootstrapping) return bootstrapping;

  bootstrapping = (async () => {
    await restoreSession();
    await loadSyncState();
    await hydrateWorkspaces();
    void hydrateProfile();
    await hydratePreferences();
    await hydrateTasks({ force: true });

    // Warm the other syncable stores so the change feed has somewhere to land.
    // These run in the background: a slow notes or boards call must never hold
    // up the first screen.
    void hydrateNotes();
    void hydrateBoards();
    void hydrateApprovals();

    void registerPushDevice(getSessionSnapshot());
    watchDayRollover();
    watchSyncConnectivity();
    void syncNow();

    return true;
  })().catch(() => false);

  return bootstrapping;
}

import { Text } from 'react-native';

import { ActionLink, ActionText, ComponentSlot, MainNav, Screen } from '../components';

export default function MeScreen() {
  return (
    <Screen
      title="Me"
      route="/me"
      purpose="See progress and control the account."
    >
      <ComponentSlot name="ProfileHeader" note="profile and account identity" />
      <ComponentSlot
        name="WorkspaceChips"
        note="Personal, Design Core, Ops B, add workspace"
      />
      <ComponentSlot
        name="MomentumCard"
        note="active momentum and peak window"
      />
      <ComponentSlot name="WeeklyStreak" note="this week's streak" />
      <ComponentSlot
        name="DailyFocusGoals"
        note="focus goal progress"
      />
      <ComponentSlot name="GrowthItems" note="growth and habit items" />
      <ComponentSlot
        name="OfflineSyncCard"
        note="offline sync and local storage"
      />
      <ComponentSlot
        name="PrivacyVaultCard"
        note="privacy and zero-knowledge vault"
      />
      <ComponentSlot
        name="AppPreferencesRow"
        note="app preferences and haptics"
      />
      <ComponentSlot name="LogoutAction" note="log out of workspace" />

      <Text>{'\n'}Navigation:</Text>
      <ActionLink href="/workspace-switcher">[ACTION] Workspace chips / Add workspace</ActionLink>
      <ActionLink href="/settings">[ACTION] Profile settings</ActionLink>
      <ActionLink href="/settings">[ACTION] Offline Sync & Local Storage</ActionLink>
      <ActionLink href="/settings">[ACTION] Privacy & Zero-Knowledge Vault</ActionLink>
      <ActionLink href="/settings">[ACTION] App Preferences & Haptics</ActionLink>
      <ActionText>[ACTION] Export Personal Archive — placeholder</ActionText>
      <ActionLink href="/">[ACTION] Log Out of Workspace — return to Splash</ActionLink>

      <MainNav active="Me" />
    </Screen>
  );
}

import { Text } from 'react-native';

import { ActionLink, ActionText, ComponentSlot, Screen } from '../components';

export default function SettingsScreen() {
  return (
    <Screen
      title="Settings & Privacy"
      route="/settings"
      purpose="Put the person in control of data, notifications, and sessions."
      backHref="/me"
      backLabel="Back to Me"
    >
      <ComponentSlot
        name="SettingsProfileStrip"
        note="profile and workspace summary"
      />
      <ComponentSlot
        name="NotificationToggles"
        note="push notifications and quiet hours"
      />
      <ComponentSlot
        name="PrivacyToggles"
        note="analytics and consent"
      />
      <ComponentSlot
        name="OfflineSyncToggle"
        note="encrypted local copy"
      />
      <ComponentSlot
        name="DataControls"
        note="export my data and delete account"
      />
      <ComponentSlot
        name="WorkspaceSessionActions"
        note="switch workspace and log out"
      />
      <ComponentSlot
        name="LegalNote"
        note="privacy and consent explanation"
      />

      <Text>{'\n'}Navigation:</Text>
      <ActionLink href="/conflict-review">[ACTION] Review a sync conflict</ActionLink>
      <ActionLink href="/workspace-switcher">[ACTION] Switch workspace</ActionLink>
      <ActionLink href="/">[ACTION] Log out — return to Splash</ActionLink>
      <ActionLink href="/me">[ACTION] Back — return to Me</ActionLink>
      <ActionText>[ACTION] Export my data — placeholder</ActionText>
      <ActionText>[ACTION] Delete account — placeholder</ActionText>
    </Screen>
  );
}

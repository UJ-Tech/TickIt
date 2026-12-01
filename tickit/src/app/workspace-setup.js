import { Text } from 'react-native';

import { ActionLink, ComponentSlot, Screen } from '../components';

export default function WorkspaceSetupScreen() {
  return (
    <Screen
      title="Workspace Setup"
      route="/workspace-setup"
      purpose="Create the first workspace and choose a working rhythm."
      backHref="/sign-in"
      backLabel="Sign In"
    >
      <ComponentSlot
        name="SetupModeSelector"
        note="Solo Flow or Team Studio"
      />
      <ComponentSlot
        name="TeamInviteRow"
        note="invite teammates before entering"
      />
      <ComponentSlot
        name="FocusCadenceSelector"
        note="25m Classic · 45m Deep · 50m Flow"
      />
      <ComponentSlot
        name="SetupActions"
        note="complete setup or configure later"
      />

      <Text>{'\n'}Navigation:</Text>
      <ActionLink href="/today">[ACTION] Complete Setup & Enter</ActionLink>
      <ActionLink href="/today">[ACTION] I&apos;ll configure this later</ActionLink>
      <ActionLink href="/sign-in">[ACTION] Back to Sign In</ActionLink>
    </Screen>
  );
}

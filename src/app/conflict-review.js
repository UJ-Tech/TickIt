import { Text } from 'react-native';

import { ActionLink, ComponentSlot, Screen } from '../components';

export default function ConflictReviewScreen() {
  return (
    <Screen
      title="Conflict Review"
      route="/conflict-review"
      purpose="Fix the rare case where the same thing changed in two places."
      backHref="/settings"
      backLabel="Close to Settings"
    >
      <ComponentSlot
        name="ConflictExplanation"
        note="what changed and where"
      />
      <ComponentSlot
        name="DeviceVersionPanel"
        note="the version on this device"
      />
      <ComponentSlot
        name="WorkspaceVersionPanel"
        note="the version from the workspace"
      />
      <ComponentSlot
        name="ConflictResolutionActions"
        note="Keep mine · Keep theirs · Keep both"
      />

      <Text>{'\n'}Navigation:</Text>
      <ActionLink href="/settings">[ACTION] Keep mine — resolve to Settings</ActionLink>
      <ActionLink href="/settings">[ACTION] Keep theirs — resolve to Settings</ActionLink>
      <ActionLink href="/settings">
        [ACTION] Keep both as separate notes — resolve to Settings
      </ActionLink>
      <ActionLink href="/settings">[ACTION] Close / backdrop — leave unresolved</ActionLink>
    </Screen>
  );
}

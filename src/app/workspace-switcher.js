import { Text } from 'react-native';

import { ActionLink, ActionText, ComponentSlot, Screen } from '../components';

export default function WorkspaceSwitcherScreen() {
  return (
    <Screen
      title="Workspace Switcher"
      route="/workspace-switcher"
      purpose="Move between personal and team contexts without mixing them up."
      backHref="/today"
      backLabel="Close to Today"
    >
      <ComponentSlot
        name="WorkspaceList"
        note="Personal · Design Core · Ops B, with role and privacy labels"
      />
      <ComponentSlot
        name="WorkspaceRow"
        note="selectable workspace with check mark"
      />
      <ComponentSlot
        name="JoinWorkspaceLink"
        note="join with an invite link"
      />
      <ComponentSlot
        name="CreateWorkspaceLink"
        note="create another space"
      />

      <Text>{'\n'}Navigation:</Text>
      <ActionLink href="/today">[ACTION] Select Personal — close to Today</ActionLink>
      <ActionLink href="/today">[ACTION] Select Design Core — close to Today</ActionLink>
      <ActionLink href="/today">[ACTION] Select Ops B — close to Today</ActionLink>
      <ActionText>[ACTION] Join workspace — placeholder</ActionText>
      <ActionText>[ACTION] Create space — placeholder</ActionText>
      <ActionLink href="/me">[ACTION] Close to Me</ActionLink>
      <ActionLink href="/settings">[ACTION] Close to Settings & Privacy</ActionLink>
    </Screen>
  );
}

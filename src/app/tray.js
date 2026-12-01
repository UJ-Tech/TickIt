import { Text } from 'react-native';

import { ActionLink, ActionText, ComponentSlot, MainNav, Screen } from '../components';

export default function TrayScreen() {
  return (
    <Screen
      title="Incoming Tray"
      route="/tray"
      purpose="Decide what to do with work that arrives from other people or workspaces."
    >
      <ComponentSlot
        name="TrayHeader"
        note="incoming count and tray settings"
      />
      <ComponentSlot
        name="TrayFilters"
        note="All / Urgent / Needs Approval"
      />
      <ComponentSlot
        name="UrgentTaskCard"
        note="urgent task from Marcus"
      />
      <ComponentSlot
        name="ApprovalCard"
        note="approval from Client A to Ops B"
      />
      <ComponentSlot
        name="DetailedDiffLink"
        note="source and automation history"
      />

      <Text>{'\n'}Navigation:</Text>
      <ActionLink href="/settings">[ACTION] Tray settings — open Settings & Privacy</ActionLink>
      <ActionText>[ACTION] Accept — placeholder, adds the item to Today</ActionText>
      <ActionLink href="/task-focus">[ACTION] Edit — open Task Focus</ActionLink>
      <ActionLink href="/channels">[ACTION] Ask — open Channels & Threads</ActionLink>
      <ActionLink href="/note-editor">[ACTION] Preview document — open Note Editor</ActionLink>
      <ActionText>[ACTION] Approve & Publish — placeholder</ActionText>
      <ActionLink href="/note-editor">[ACTION] Request Changes — open Note Editor</ActionLink>
      <ActionLink href="/rules">[ACTION] View Detailed Diff & Run Log — open Rules</ActionLink>

      <MainNav active="Tray" />
    </Screen>
  );
}

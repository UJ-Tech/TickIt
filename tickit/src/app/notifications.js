import { Text } from 'react-native';

import { ActionLink, ActionText, ComponentSlot, Screen } from '../components';

export default function NotificationsScreen() {
  return (
    <Screen
      title="Notifications"
      route="/notifications"
      purpose="Show only the things that need a person's attention."
      backHref="/today"
      backLabel="Close to Today"
    >
      <ComponentSlot
        name="NotificationsTopSheet"
        note="top sheet container with mark all read"
      />
      <ComponentSlot
        name="AssignmentNotification"
        note="assignment with Open and Edit actions"
      />
      <ComponentSlot
        name="ApprovalNotification"
        note="approval request with Approve and Edit actions"
      />
      <ComponentSlot
        name="MentionNotification"
        note="mention with an Open action"
      />
      <ComponentSlot
        name="MarkAllReadAction"
        note="clears the unread state"
      />

      <Text>{'\n'}Navigation:</Text>
      <ActionLink href="/tray">[ACTION] Open assignment — open Tray</ActionLink>
      <ActionLink href="/task-focus">[ACTION] Edit assignment — open Task Focus</ActionLink>
      <ActionText>[ACTION] Approve approval — placeholder</ActionText>
      <ActionLink href="/note-editor">[ACTION] Edit approval — open Note Editor</ActionLink>
      <ActionLink href="/channels">[ACTION] Open mention — open Channels & Threads</ActionLink>
      <ActionText>[ACTION] Mark all read — placeholder</ActionText>
      <ActionLink href="/today">[ACTION] Close / backdrop — return to Today</ActionLink>
    </Screen>
  );
}

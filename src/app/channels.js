import { Text } from 'react-native';

import { ActionLink, ActionText, ComponentSlot, Screen } from '../components';

export default function ChannelsScreen() {
  return (
    <Screen
      title="Channels & Threads"
      route="/channels"
      purpose="Keep the conversation next to the work."
      backHref="/today"
      backLabel="Back to Today"
    >
      <ComponentSlot
        name="ChannelTabs"
        note="#design-sync · #ops-handoff · Threads"
      />
      <ComponentSlot
        name="MessageList"
        note="messages from teammates"
      />
      <ComponentSlot
        name="ThreadCard"
        note="focused thread with replies"
      />
      <ComponentSlot
        name="ReplyComposer"
        note="reply input and send action"
      />

      <Text>{'\n'}Navigation:</Text>
      <ActionLink href="/notifications">[ACTION] Notification bell — open Notifications</ActionLink>
      <ActionLink href="/note-editor">[ACTION] Open the linked approval note</ActionLink>
      <ActionText>[ACTION] Send reply — placeholder</ActionText>
      <ActionLink href="/today">[ACTION] Back — return to Today</ActionLink>
    </Screen>
  );
}

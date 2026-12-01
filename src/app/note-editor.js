import { Text } from 'react-native';

import { ActionLink, ActionText, ComponentSlot, Screen } from '../components';

export default function NoteEditorScreen() {
  return (
    <Screen
      title="Note Editor"
      route="/note-editor"
      purpose="Write a note, prepare an approval, and hand work to another workspace."
      backHref="/boards"
      backLabel="Back to Boards"
    >
      <ComponentSlot
        name="NoteWorkspaceBadge"
        note="which workspace owns the note"
      />
      <ComponentSlot
        name="NoteStatusBadges"
        note="Draft and saved-on-device states"
      />
      <ComponentSlot name="NoteTitleField" note="note title" />
      <ComponentSlot
        name="NoteContentEditor"
        note="Markdown-lite note content"
      />
      <ComponentSlot name="NoteChecklist" note="checklist items" />
      <ComponentSlot
        name="ConvertToTaskAction"
        note="turn the note into a task"
      />
      <ComponentSlot
        name="ApprovalPath"
        note="Draft → In review → Approved"
      />
      <ComponentSlot
        name="NoteActionsMenu"
        note="more note actions"
      />

      <Text>{'\n'}Navigation:</Text>
      <ActionLink href="/task-focus">[ACTION] Convert to task — open the new task</ActionLink>
      <ActionText>[ACTION] Send for review — placeholder</ActionText>
      <ActionLink href="/rules">[ACTION] Approve note — open the triggered rule</ActionLink>
      <ActionLink href="/tray">[ACTION] Back to the approval source in Tray</ActionLink>
      <ActionLink href="/boards">[ACTION] Back — return to Boards</ActionLink>
    </Screen>
  );
}

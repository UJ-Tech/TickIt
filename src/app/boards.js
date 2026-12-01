import { Text } from 'react-native';

import { ActionLink, ActionText, ComponentSlot, MainNav, Screen, TopBar } from '../components';

export default function BoardsScreen() {
  return (
    <Screen
      title="Boards"
      route="/boards"
      purpose="See the same work as cards, a priority matrix, or notes."
    >
      <TopBar />
      <ComponentSlot
        name="BoardFilters"
        note="filter and sort controls"
      />
      <ComponentSlot
        name="BoardViewSwitcher"
        note="Kanban / Eisenhower / List & Notes"
      />
      <ComponentSlot name="KanbanColumn" note="columns of task cards" />
      <ComponentSlot
        name="EisenhowerMatrix"
        note="priority matrix view"
      />
      <ComponentSlot
        name="NotesList"
        note="notes and pinned memo"
      />
      <ComponentSlot
        name="ChecklistItem"
        note="toggleable checklist rows"
      />
      <ComponentSlot
        name="NewCardButton"
        note="creates a card through Quick Add"
      />

      <Text>{'\n'}Navigation:</Text>
      <ActionText>[ACTION] Filter — placeholder</ActionText>
      <ActionLink href="/quick-add">[ACTION] New Card / Add — open Quick Add</ActionLink>
      <ActionLink href="/note-editor">[ACTION] Expand Note — open Note Editor</ActionLink>
      <ActionLink href="/task-focus">[ACTION] Open a task card</ActionLink>
      <ActionLink href="/search">[ACTION] Search boards</ActionLink>

      <MainNav active="Boards" />
    </Screen>
  );
}

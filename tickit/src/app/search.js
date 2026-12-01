import { Text } from 'react-native';

import { ActionLink, ComponentSlot, Screen } from '../components';

export default function SearchScreen() {
  return (
    <Screen
      title="Search"
      route="/search"
      purpose="Find anything without guessing which screen it lives on."
      backHref="/today"
      backLabel="Close to Today"
    >
      <ComponentSlot
        name="SearchField"
        note="type to filter results immediately"
      />
      <ComponentSlot
        name="SearchTypeChips"
        note="All / Tasks / Notes / People / Messages"
      />
      <ComponentSlot
        name="SearchResults"
        note="best matches across the workspace"
      />
      <ComponentSlot
        name="OfflineIndexNote"
        note="search also works from the local index"
      />

      <Text>{'\n'}Navigation:</Text>
      <ActionLink href="/task-focus">[ACTION] Open a task result</ActionLink>
      <ActionLink href="/note-editor">[ACTION] Open a note result</ActionLink>
      <ActionLink href="/me">[ACTION] Open a person result</ActionLink>
      <ActionLink href="/channels">[ACTION] Open a message result</ActionLink>
      <ActionLink href="/tray">[ACTION] Open a tray result</ActionLink>
      <ActionLink href="/today">[ACTION] Close / backdrop — return to Today</ActionLink>
    </Screen>
  );
}

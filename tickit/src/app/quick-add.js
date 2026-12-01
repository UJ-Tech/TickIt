import { Text } from 'react-native';

import { ActionLink, ComponentSlot, Screen } from '../components';

export default function QuickAddScreen() {
  return (
    <Screen
      title="Quick Add"
      route="/quick-add"
      purpose="Capture a task in a few seconds."
      backHref="/today"
      backLabel="Close to Today"
    >
      <ComponentSlot
        name="QuickAddSheet"
        note="bottom sheet container"
      />
      <ComponentSlot
        name="QuickAddTitleField"
        note="task title input"
      />
      <ComponentSlot
        name="QuickAttributeChips"
        note="Today · 30m · Important · Design Core"
      />
      <ComponentSlot
        name="QuickAddSummary"
        note="due date, focus length, and space"
      />
      <ComponentSlot
        name="AddTaskButton"
        note="save offline first, then sync"
      />

      <Text>{'\n'}Navigation:</Text>
      <ActionLink href="/today">[ACTION] Add task — return to Today</ActionLink>
      <ActionLink href="/today">[ACTION] Close / backdrop — return to Today</ActionLink>
    </Screen>
  );
}

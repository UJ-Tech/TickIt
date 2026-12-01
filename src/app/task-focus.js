import { Text } from 'react-native';

import { ActionLink, ActionText, ComponentSlot, Screen } from '../components';

export default function TaskFocusScreen() {
  return (
    <Screen
      title="Task Focus"
      route="/task-focus"
      purpose="Give one task a calm, single-purpose space."
      backHref="/today"
      backLabel="Close to Today"
    >
      <ComponentSlot name="TaskHeader" note="task title and close action" />
      <ComponentSlot
        name="TaskTags"
        note="urgent and design tags"
      />
      <ComponentSlot
        name="TaskTimeAllocation"
        note="time planned for this task"
      />
      <ComponentSlot
        name="ContributorList"
        note="people working on the task"
      />
      <ComponentSlot
        name="FocusTimer"
        note="countdown and session state"
      />
      <ComponentSlot
        name="FocusControls"
        note="+5 Min, Pause / Play, Skip"
      />
      <ComponentSlot
        name="BinauralFlowToggle"
        note="Binaural Flow (10Hz)"
      />
      <ComponentSlot
        name="StartFocusSessionButton"
        note="starts a focus session"
      />
      <ComponentSlot
        name="CollaboratorWorkDetails"
        note="assignment details from collaborators"
      />

      <Text>{'\n'}Navigation:</Text>
      <ActionLink href="/today">[ACTION] Close — return to Today</ActionLink>
      <ActionLink href="/timeline">[ACTION] See this task on Timeline</ActionLink>
      <ActionText>[ACTION] Start Focus Session — placeholder</ActionText>
    </Screen>
  );
}

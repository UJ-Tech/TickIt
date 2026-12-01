import { Text } from 'react-native';

import {
  ActionLink,
  ActionText,
  ComponentSlot,
  FocusCapsule,
  MainNav,
  Screen,
  TopBar,
} from '../components';

export default function TodayScreen() {
  return (
    <Screen
      title="Today"
      route="/today"
      purpose="See the shape of the day and decide what matters now."
    >
      <TopBar />
      <ComponentSlot name="DateStrip" note="day pills for the visible day" />
      <ComponentSlot
        name="MomentumSummary"
        note="weekly streak · 8 tasks aligned · 3 completed"
      />
      <ComponentSlot
        name="DaySummaryCards"
        note="priority · deep work · done"
      />
      <ComponentSlot
        name="TodayTaskList"
        note="task cards for the selected day"
      />
      <FocusCapsule />

      <Text>{'\n'}Navigation:</Text>
      <ActionLink href="/task-focus">[ACTION] Open a task card</ActionLink>
      <ActionText>[ACTION] Mark Done — placeholder</ActionText>

      <MainNav active="Today" />
    </Screen>
  );
}

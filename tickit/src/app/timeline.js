import { Text } from 'react-native';

import { ActionLink, ComponentSlot, FocusCapsule, MainNav, Screen, TopBar } from '../components';

export default function TimelineScreen() {
  return (
    <Screen
      title="Timeline"
      route="/timeline"
      purpose="Plan the day as time blocks instead of a long list."
    >
      <TopBar />
      <ComponentSlot
        name="TimelineViewSwitcher"
        note="Day / Week / Month"
      />
      <ComponentSlot name="DateStrip" note="date pills for the visible range" />
      <ComponentSlot name="TimeGrid" note="time labels and grid lines" />
      <ComponentSlot
        name="WorkBlocks"
        note="scheduled task blocks with current-time marker"
      />
      <ComponentSlot
        name="CurrentTimeMarker"
        note="shows now on the timeline"
      />
      <FocusCapsule />

      <Text>{'\n'}Navigation:</Text>
      <ActionLink href="/task-focus">[ACTION] Open a time block</ActionLink>

      <MainNav active="Timeline" />
    </Screen>
  );
}

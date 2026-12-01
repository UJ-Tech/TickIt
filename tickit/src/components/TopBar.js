import { Text, View } from 'react-native';

import { wireframe } from '../styles/wireframe';
import NotificationButton from './NotificationButton';
import SearchButton from './SearchButton';
import WorkspaceChip from './WorkspaceChip';

export default function TopBar({
  workspace = true,
  notifications = true,
  search = true,
}) {
  return (
    <View style={wireframe.slot}>
      <Text>[COMPONENT] TopBar</Text>
      {workspace ? <WorkspaceChip /> : null}
      {notifications ? <NotificationButton /> : null}
      {search ? <SearchButton /> : null}
    </View>
  );
}

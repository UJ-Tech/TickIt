import { Link } from 'expo-router';

import { wireframe } from '../styles/wireframe';

export default function WorkspaceChip() {
  return (
    <Link href="/workspace-switcher" style={wireframe.action}>
      [COMPONENT] WorkspaceChip — open Workspace Switcher
    </Link>
  );
}

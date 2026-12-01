import { Link } from 'expo-router';

import { wireframe } from '../styles/wireframe';

export default function FocusCapsule() {
  return (
    <Link href="/task-focus" style={wireframe.action}>
      [COMPONENT] FocusCapsule — open Task Focus
    </Link>
  );
}

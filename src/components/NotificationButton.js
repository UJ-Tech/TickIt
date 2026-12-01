import { Link } from 'expo-router';

import { wireframe } from '../styles/wireframe';

export default function NotificationButton() {
  return (
    <Link href="/notifications" style={wireframe.action}>
      [COMPONENT] NotificationButton (bell) — open Notifications
    </Link>
  );
}

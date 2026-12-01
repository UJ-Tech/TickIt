import { Link } from 'expo-router';

import { wireframe } from '../styles/wireframe';

// Wireframe-only action link. Remove `wireframe.action` styling before production.
export default function ActionLink({ href, children }) {
  return (
    <Link href={href} style={wireframe.action}>
      {children}
    </Link>
  );
}

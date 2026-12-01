import { Link } from 'expo-router';

import { wireframe } from '../styles/wireframe';

export default function SearchButton() {
  return (
    <Link href="/search" style={wireframe.action}>
      [COMPONENT] SearchButton — open Search
    </Link>
  );
}

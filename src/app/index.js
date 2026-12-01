import { Text } from 'react-native';

import { ActionLink, ComponentSlot, Screen } from '../components';

export default function SplashScreen() {
  return (
    <Screen
      title="Splash"
      route="/"
      purpose="Welcome. Set the tone and get into a sample day in one tap."
    >
      <ComponentSlot name="SplashBrandMark" note="Tickit mark and wordmark" />
      <ComponentSlot
        name="SplashPromise"
        note="Your day, already shaped."
      />
      <ComponentSlot
        name="SampleDayPreview"
        note="small preview of a real day"
      />
      <ComponentSlot
        name="TrustRow"
        note="private by default · team-aware · offline-first"
      />
      <ComponentSlot
        name="SplashActions"
        note="primary and secondary entry actions"
      />

      <Text>{'\n'}Navigation:</Text>
      <ActionLink href="/sign-in">[ACTION] Start with a sample day</ActionLink>
      <ActionLink href="/sign-in">[ACTION] I already have an account</ActionLink>
      <ActionLink href="/sign-in">[ACTION] Skip</ActionLink>
    </Screen>
  );
}

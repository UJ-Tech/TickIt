import { Text } from 'react-native';

import { ActionLink, ActionText, ComponentSlot, Screen } from '../components';

export default function SignInScreen() {
  return (
    <Screen
      title="Sign In"
      route="/sign-in"
      purpose="Get into a workspace safely."
      backHref="/"
      backLabel="Splash"
    >
      <ComponentSlot
        name="AuthForm"
        note="email, password, remember this device for 30 days"
      />
      <ComponentSlot
        name="SocialAuthButtons"
        note="Continue with Google and Continue with Apple"
      />
      <ComponentSlot name="TrustStrip" note="secure sign-in note" />
      <ComponentSlot
        name="LegalLinks"
        note="Privacy Policy and Terms of Service"
      />

      <Text>{'\n'}Navigation:</Text>
      <ActionLink href="/today">[ACTION] Continue with Google</ActionLink>
      <ActionLink href="/today">[ACTION] Continue with Apple</ActionLink>
      <ActionLink href="/today">[ACTION] Sign In to Workspace</ActionLink>
      <ActionLink href="/workspace-setup">[ACTION] Create an account</ActionLink>
      <ActionText>[ACTION] Forgot password — placeholder</ActionText>
      <ActionText>[ACTION] Privacy Policy / Terms of Service — external links later</ActionText>
    </Screen>
  );
}

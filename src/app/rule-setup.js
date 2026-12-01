import { Text } from 'react-native';

import { ActionLink, ComponentSlot, Screen } from '../components';

export default function RuleSetupScreen() {
  return (
    <Screen
      title="Rule Setup"
      route="/rule-setup"
      purpose="Build a safe handoff between workspaces."
      backHref="/rules"
      backLabel="Close to Rules"
    >
      <ComponentSlot
        name="RuleTriggerSection"
        note="When this happens"
      />
      <ComponentSlot
        name="RuleActionSection"
        note="Do this in Ops B"
      />
      <ComponentSlot
        name="FieldMappingSection"
        note="which fields cross workspaces"
      />
      <ComponentSlot
        name="RuleGuardrailsSection"
        note="permissions, limits, and loop protection"
      />
      <ComponentSlot
        name="SaveRuleButton"
        note="save and enable the rule"
      />

      <Text>{'\n'}Navigation:</Text>
      <ActionLink href="/rules">[ACTION] Save rule — return to Rules</ActionLink>
      <ActionLink href="/rules">[ACTION] Close / backdrop — return to Rules</ActionLink>
    </Screen>
  );
}

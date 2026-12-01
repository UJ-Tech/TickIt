import { Text } from 'react-native';

import { ActionLink, ActionText, ComponentSlot, Screen } from '../components';

export default function RulesScreen() {
  return (
    <Screen
      title="Rules & Automations"
      route="/rules"
      purpose="Let boring handoffs happen without hiding what happened."
      backHref="/tray"
      backLabel="Back to Tray"
    >
      <ComponentSlot
        name="AutomationBanner"
        note="quiet automation explanation"
      />
      <ComponentSlot
        name="CrossWorkspaceRuleCard"
        note="Client A approval → create Ops B follow-up"
      />
      <ComponentSlot
        name="WorkspaceRuleCard"
        note="Urgent due-today → place in Today"
      />
      <ComponentSlot
        name="RuleRunHistory"
        note="each run, its result, and the audit link"
      />
      <ComponentSlot
        name="AddRuleButton"
        note="opens Rule Setup"
      />

      <Text>{'\n'}Navigation:</Text>
      <ActionLink href="/rule-setup">[ACTION] Add rule — open Rule Setup</ActionLink>
      <ActionLink href="/rule-setup">[ACTION] Edit rule — open Rule Setup</ActionLink>
      <ActionText>[ACTION] Pause rule / Resume rule — placeholder</ActionText>
      <ActionText>[ACTION] View run history — placeholder</ActionText>
      <ActionLink href="/tray">[ACTION] Back to Tray</ActionLink>
      <ActionLink href="/settings">[ACTION] Open Settings & Privacy</ActionLink>
    </Screen>
  );
}

import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { createRule } from '../api/client';
import { ScreenFade } from '../components/warm';
import { useSession } from '../store/session';
import { useWorkspace } from '../store/workspace';
import { colors, radii, shadows, spacing, type } from '../theme/tokens';

const TRIGGERS = [
  { key: 'task.completed', label: 'Task completed' },
  { key: 'task.approved', label: 'Task approved' },
  { key: 'note.approved', label: 'Note approved' },
  { key: 'approval.approved', label: 'Approval approved' },
];

const ACTIONS = [
  { key: 'create_task', label: 'Create task' },
  { key: 'send_notification', label: 'Send notification' },
];

const PRIORITIES = ['low', 'medium', 'high', 'urgent'];

export default function RuleSetupScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const session = useSession();
  const workspace = useWorkspace();
  const demo = session.demo;

  const [name, setName] = useState('');
  const [trigger, setTrigger] = useState(TRIGGERS[0].key);
  const [action, setAction] = useState(ACTIONS[0].key);
  const [taskTitle, setTaskTitle] = useState('');
  const [priority, setPriority] = useState('medium');
  const [targetWorkspaceId, setTargetWorkspaceId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const otherWorkspaces = workspace.workspaces.filter(
    (item) => item.id && item.id !== workspace.id,
  );

  function close() {
    if (router.canGoBack()) router.back();
    else router.replace('/rules');
  }

  async function save() {
    if (saving) return;

    const trimmedName = name.trim();

    if (!trimmedName) {
      setError('Give the rule a name first.');
      return;
    }

    if (demo || !workspace.id) {
      setError('Sign in to save a rule.');
      return;
    }

    setSaving(true);
    setError('');

    const actionConfig = {};

    if (action === 'create_task') {
      if (taskTitle.trim()) actionConfig.title = taskTitle.trim();
      actionConfig.priority = priority;
    }

    try {
      await createRule(workspace.id, {
        name: trimmedName,
        trigger_event: trigger,
        action_type: action,
        action_config: actionConfig,
        ...(targetWorkspaceId
          ? { target_workspace_id: targetWorkspaceId }
          : null),
      });

      router.replace('/rules');
    } catch (err) {
      setError(err?.message || 'Unable to save the rule.');
      setSaving(false);
    }
  }

  return (
    <ScreenFade style={styles.root}>
      <ScrollView
        style={styles.flex}
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: insets.top + 14,
            paddingBottom: insets.bottom + spacing.xxl,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close rule setup"
            onPress={close}
            style={({ pressed }) => [
              styles.iconBtn,
              pressed && styles.pressed,
            ]}
          >
            <Ionicons name="close" size={18} color={colors.onSurface} />
          </Pressable>

          <View style={styles.headerCopy}>
            <Text style={styles.headerTitle}>Rule Setup</Text>
            <Text style={styles.headerSub}>
              {workspace.name || 'Build a safe handoff'}
            </Text>
          </View>
        </View>

        {demo ? (
          <View style={styles.demoCard}>
            <Text style={styles.demoTitle}>Demo rules stay read-only</Text>
            <Text style={styles.demoText}>
              Sign in to create automations for your workspace.
            </Text>
          </View>
        ) : null}

        <View style={styles.section}>
          <Text style={styles.sectionLabel}>NAME</Text>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="Client A approval → Ops B follow-up"
            placeholderTextColor={colors.secondary}
            style={styles.input}
            maxLength={120}
            editable={!saving}
          />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionLabel}>WHEN THIS HAPPENS</Text>
          <View style={styles.chipWrap}>
            {TRIGGERS.map((item) => {
              const active = trigger === item.key;

              return (
                <Pressable
                  key={item.key}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: active }}
                  onPress={() => setTrigger(item.key)}
                  style={({ pressed }) => [
                    styles.chip,
                    active && styles.chipActive,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text
                    style={[styles.chipText, active && styles.chipTextActive]}
                  >
                    {item.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionLabel}>DO THIS</Text>
          <View style={styles.chipWrap}>
            {ACTIONS.map((item) => {
              const active = action === item.key;

              return (
                <Pressable
                  key={item.key}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: active }}
                  onPress={() => setAction(item.key)}
                  style={({ pressed }) => [
                    styles.chip,
                    active && styles.chipActive,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text
                    style={[styles.chipText, active && styles.chipTextActive]}
                  >
                    {item.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {action === 'create_task' ? (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>FOLLOW-UP TASK</Text>
            <TextInput
              value={taskTitle}
              onChangeText={setTaskTitle}
              placeholder="Ops B: publish handoff"
              placeholderTextColor={colors.secondary}
              style={styles.input}
              maxLength={120}
              editable={!saving}
            />

            <View style={styles.chipWrap}>
              {PRIORITIES.map((item) => {
                const active = priority === item;

                return (
                  <Pressable
                    key={item}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: active }}
                    onPress={() => setPriority(item)}
                    style={({ pressed }) => [
                      styles.priorityChip,
                      active && styles.priorityChipActive,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Text
                      style={[
                        styles.priorityText,
                        active && styles.priorityTextActive,
                      ]}
                    >
                      {item}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}

        {otherWorkspaces.length > 0 ? (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>IN THIS WORKSPACE</Text>
            <View style={styles.chipWrap}>
              <Pressable
                accessibilityRole="radio"
                accessibilityState={{ selected: !targetWorkspaceId }}
                onPress={() => setTargetWorkspaceId(null)}
                style={({ pressed }) => [
                  styles.chip,
                  !targetWorkspaceId && styles.chipActive,
                  pressed && styles.pressed,
                ]}
              >
                <Text
                  style={[
                    styles.chipText,
                    !targetWorkspaceId && styles.chipTextActive,
                  ]}
                >
                  Current workspace
                </Text>
              </Pressable>

              {otherWorkspaces.map((item) => {
                const active = targetWorkspaceId === item.id;

                return (
                  <Pressable
                    key={item.id}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: active }}
                    onPress={() => setTargetWorkspaceId(item.id)}
                    style={({ pressed }) => [
                      styles.chip,
                      active && styles.chipActive,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Text
                      style={[styles.chipText, active && styles.chipTextActive]}
                    >
                      {item.name}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}

        <View style={styles.guardrail}>
          <Ionicons name="shield-checkmark-outline" size={14} color={colors.tertiary} />
          <Text style={styles.guardrailText}>
            Rules can only create a task or send a notification, and every run is
            recorded in history.
          </Text>
        </View>

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Save rule"
          accessibilityState={{ disabled: saving || demo }}
          disabled={saving || demo}
          onPress={save}
          style={({ pressed }) => [
            styles.saveBtn,
            (saving || demo) && styles.saveDisabled,
            pressed && styles.pressed,
          ]}
        >
          {saving ? (
            <ActivityIndicator size="small" color={colors.onPrimaryContainer} />
          ) : (
            <Text style={styles.saveText}>Save rule</Text>
          )}
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Cancel rule setup"
          onPress={close}
          style={({ pressed }) => [
            styles.cancelBtn,
            pressed && styles.pressed,
          ]}
        >
          <Text style={styles.cancelText}>Cancel</Text>
        </Pressable>
      </ScrollView>
    </ScreenFade>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.surface,
  },
  flex: {
    flex: 1,
  },
  content: {
    paddingHorizontal: spacing.xl,
    gap: spacing.lg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineFaint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCopy: {
    flex: 1,
  },
  headerTitle: {
    ...type.headlineSm,
    fontSize: 18,
  },
  headerSub: {
    ...type.bodySm,
    fontSize: 11,
    marginTop: 2,
  },
  demoCard: {
    padding: spacing.md,
    borderRadius: radii.lg,
    backgroundColor: colors.surfaceContainer,
  },
  demoTitle: {
    ...type.labelLg,
    fontSize: 12,
  },
  demoText: {
    ...type.bodySm,
    fontSize: 10.5,
    marginTop: 2,
  },
  section: {
    gap: spacing.sm,
  },
  sectionLabel: {
    ...type.labelSm,
    fontSize: 9,
    color: colors.secondary,
  },
  input: {
    minHeight: 46,
    paddingHorizontal: spacing.lg,
    paddingVertical: 12,
    borderRadius: radii.lg,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineFaint,
    ...type.bodyMd,
    fontSize: 12.5,
    color: colors.onSurface,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainer,
  },
  chipActive: {
    backgroundColor: colors.inverseSurface,
  },
  chipText: {
    ...type.labelSm,
    fontSize: 9.5,
    letterSpacing: 0,
    color: colors.onSurface,
  },
  chipTextActive: {
    color: colors.primaryContainer,
  },
  priorityChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainerLow,
  },
  priorityChipActive: {
    backgroundColor: colors.amberSoft,
  },
  priorityText: {
    ...type.labelSm,
    fontSize: 9,
    letterSpacing: 0,
    color: colors.secondary,
    textTransform: 'capitalize',
  },
  priorityTextActive: {
    color: colors.primary,
  },
  guardrail: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radii.lg,
    backgroundColor: colors.emeraldSoft,
  },
  guardrailText: {
    ...type.bodySm,
    fontSize: 10.5,
    lineHeight: 15,
    color: colors.onSurface,
    flex: 1,
  },
  error: {
    ...type.bodySm,
    fontSize: 10.5,
    color: '#ba1a1a',
  },
  saveBtn: {
    height: 46,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primaryContainer,
    ...shadows.accent,
  },
  saveDisabled: {
    opacity: 0.5,
  },
  saveText: {
    ...type.labelLg,
    fontSize: 12,
    color: colors.onPrimaryContainer,
  },
  cancelBtn: {
    alignItems: 'center',
    paddingVertical: spacing.sm,
  },
  cancelText: {
    ...type.labelMd,
    fontSize: 11,
    color: colors.secondary,
  },
  pressed: {
    opacity: 0.68,
  },
});

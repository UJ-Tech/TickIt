import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CheckGlyph, ScreenFade, WarmBottomBar } from '../components/warm';
import { isDoneStatus } from '../data/tasks';
import { approveTask, useTasks } from '../store/tasks';
import { colors, radii, shadows, spacing, type } from '../theme/tokens';

const MENTION = {
  id: 'mention',
  kind: 'mention',
  title: 'Lena mentioned you in #design-system',
  meta: '“Can you confirm the dock spacing?”',
  when: '8m ago',
};

export default function NotificationsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { tasks } = useTasks();
  const [read, setRead] = useState(false);

  const assignment = tasks.find((task) => task.id === 'draft-shells');
  const approval = tasks.find((task) => task.id === 'recipe-trigger');

  const assignmentOpen = assignment ? !isDoneStatus(assignment.status) : false;

  return (
    <ScreenFade style={styles.root}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: insets.top + 14,
            paddingBottom: insets.bottom + 200,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <View>
            <Text style={styles.title}>Notifications</Text>
            <Text style={styles.subtitle}>
              Only the things that need a person’s attention
            </Text>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Mark all read"
            onPress={() => setRead(true)}
            style={({ pressed }) => [
              styles.markBtn,
              read && styles.markBtnRead,
              pressed && styles.pressed,
            ]}
          >
            <Text style={[styles.markText, read && styles.markTextRead]}>
              {read ? 'All read' : 'Mark all read'}
            </Text>
          </Pressable>
        </View>

        {!read ? <View style={styles.unreadPill} /> : null}

        <Text style={styles.groupLabel}>APPROVALS &amp; ASSIGNMENTS</Text>

        {assignment ? (
          <View style={styles.card}>
            <View style={styles.cardTop}>
              <View style={styles.badgeAssignment}>
                <Text style={styles.badgeAssignmentText}>ASSIGNMENT</Text>
              </View>
              <Text style={styles.when}>12m ago</Text>
            </View>

            <Text style={styles.cardTitle}>{assignment.title}</Text>
            <Text style={styles.cardBody} numberOfLines={2}>
              {assignment.description}
            </Text>

            <View style={styles.cardActions}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Open assignment"
                onPress={() =>
                  router.push({
                    pathname: '/task-focus',
                    params: { id: assignment.id },
                  })
                }
                style={({ pressed }) => [
                  styles.softBtn,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.softBtnText}>Open</Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Edit assignment"
                onPress={() =>
                  router.push({
                    pathname: '/task-focus',
                    params: { id: assignment.id },
                  })
                }
                style={({ pressed }) => [
                  styles.primaryBtn,
                  pressed && styles.btnPressed,
                ]}
              >
                <Text style={styles.primaryBtnText}>
                  {assignmentOpen ? 'Edit' : 'Done'}
                </Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        {approval ? (
          <View style={styles.card}>
            <View style={styles.cardTop}>
              <View style={styles.badgeApproval}>
                <Text style={styles.badgeApprovalText}>APPROVAL REQUEST</Text>
              </View>
              <Text style={styles.when}>26m ago</Text>
            </View>

            <Text style={styles.cardTitle}>
              Approve “Q4 Marketing Deliverables” for Ops B
            </Text>
            <Text style={styles.cardBody}>
              Elena Vance asked for a publish decision on the client note.
            </Text>

            <View style={styles.cardActions}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Open approval"
                onPress={() => router.push('/tray')}
                style={({ pressed }) => [
                  styles.softBtn,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.softBtnText}>Open</Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Approve request"
                onPress={() => approveTask(approval.id)}
                style={({ pressed }) => [
                  styles.approveBtn,
                  pressed && styles.btnPressed,
                ]}
              >
                <CheckGlyph color={colors.white} size={12} />
                <Text style={styles.approveText}>
                  {isDoneStatus(approval.status) ? 'Approved' : 'Approve'}
                </Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        <View style={styles.card}>
          <View style={styles.cardTop}>
            <View style={styles.badgeMention}>
              <Text style={styles.badgeMentionText}>MENTION</Text>
            </View>
            <Text style={styles.when}>{MENTION.when}</Text>
          </View>

          <Text style={styles.cardTitle}>{MENTION.title}</Text>
          <Text style={styles.cardBody}>{MENTION.meta}</Text>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open mention"
            onPress={() => router.push('/channels')}
            style={({ pressed }) => [
              styles.softBtn,
              styles.mentionBtn,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.softBtnText}>Open thread</Text>
          </Pressable>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back to today"
          onPress={() => router.back()}
          style={({ pressed }) => [
            styles.closeLink,
            pressed && styles.pressed,
          ]}
        >
          <Text style={styles.closeText}>Close</Text>
        </Pressable>
      </ScrollView>

      <View
        style={[
          styles.bottomWrap,
          { paddingBottom: Math.max(insets.bottom, 12) },
        ]}
        pointerEvents="box-none"
      >
        <WarmBottomBar active="Today" />
      </View>
    </ScreenFade>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.surface,
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: spacing.xl,
    gap: spacing.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  title: {
    ...type.headlineMobile,
    fontSize: 22,
    lineHeight: 28,
  },
  subtitle: {
    ...type.bodySm,
    fontSize: 10.5,
    marginTop: 2,
    maxWidth: 230,
  },
  markBtn: {
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainer,
  },
  markBtnRead: {
    backgroundColor: colors.emeraldSoft,
  },
  markText: {
    ...type.labelMd,
    fontSize: 10,
    color: colors.onSecondaryContainer,
  },
  markTextRead: {
    color: colors.emerald,
  },
  unreadPill: {
    width: 8,
    height: 8,
    borderRadius: radii.pill,
    backgroundColor: colors.primaryContainer,
    marginTop: -6,
  },
  groupLabel: {
    ...type.labelSm,
    fontSize: 9,
    letterSpacing: 0.9,
    color: colors.secondary,
    marginTop: spacing.sm,
  },
  card: {
    padding: spacing.lg,
    borderRadius: radii.xl,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
    gap: spacing.sm,
    ...shadows.card,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  badgeAssignment: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radii.pill,
    backgroundColor: colors.amberSoft,
  },
  badgeAssignmentText: {
    ...type.labelSm,
    fontSize: 8.5,
    color: '#8a5a00',
  },
  badgeApproval: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radii.pill,
    backgroundColor: '#b8f5d8',
  },
  badgeApprovalText: {
    ...type.labelSm,
    fontSize: 8.5,
    color: '#006c49',
  },
  badgeMention: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainer,
  },
  badgeMentionText: {
    ...type.labelSm,
    fontSize: 8.5,
    color: colors.onSecondaryContainer,
  },
  when: {
    ...type.labelSm,
    fontSize: 9,
    letterSpacing: 0,
    color: colors.secondary,
  },
  cardTitle: {
    ...type.headlineSm,
    fontSize: 14,
    lineHeight: 19,
  },
  cardBody: {
    ...type.bodySm,
    fontSize: 11,
    lineHeight: 16,
  },
  cardActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  softBtn: {
    paddingHorizontal: spacing.lg,
    paddingVertical: 9,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainer,
  },
  softBtnText: {
    ...type.labelMd,
    fontSize: 10.5,
    color: colors.onSurface,
  },
  mentionBtn: {
    alignSelf: 'flex-start',
    marginTop: spacing.xs,
  },
  primaryBtn: {
    paddingHorizontal: spacing.lg,
    paddingVertical: 9,
    borderRadius: radii.pill,
    backgroundColor: colors.primaryContainer,
  },
  primaryBtnText: {
    ...type.labelMd,
    fontSize: 10.5,
    color: colors.onPrimaryFixed,
  },
  approveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: spacing.lg,
    paddingVertical: 9,
    borderRadius: radii.pill,
    backgroundColor: '#30c88f',
  },
  approveText: {
    ...type.labelMd,
    fontSize: 10.5,
    color: '#00301f',
  },
  closeLink: {
    alignItems: 'center',
    paddingVertical: spacing.md,
  },
  closeText: {
    ...type.labelMd,
    fontSize: 11,
    color: colors.secondary,
  },
  pressed: {
    opacity: 0.7,
  },
  btnPressed: {
    transform: [{ scale: 0.97 }],
  },
  bottomWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.sm,
  },
});

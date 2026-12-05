import { isDoneStatus } from './tasks';

/** Board helpers shared by the Kanban, Eisenhower, and List views. */

export const BOARD_COLUMNS = [
  {
    key: 'todo',
    label: 'To Do',
    hint: 'Captured and not started',
    statuses: ['draft', 'scheduled', 'ready'],
  },
  {
    key: 'doing',
    label: 'In Progress',
    hint: 'Being worked on',
    statuses: ['joined'],
  },
  {
    key: 'done',
    label: 'Completed',
    hint: 'Closed out',
    statuses: ['done', 'approved'],
  },
];

/** Upcoming work only, so the board stays readable. */
export function tasksForBoard(tasks, { from = 0, to = 7 } = {}) {
  return tasks.filter(
    (task) =>
      task.ordinal >= from &&
      task.ordinal <= to &&
      task.kind !== 'break' &&
      task.kind !== 'wrap',
  );
}

export function groupByColumn(tasks) {
  return BOARD_COLUMNS.map((column) => ({
    ...column,
    items: tasks.filter((task) => column.statuses.includes(task.status)),
  }));
}

const PRIORITY_RANK = { urgent: 0, high: 1, normal: 2, low: 3 };

export function prioritizedTasks(tasks) {
  return tasks
    .slice()
    .sort((a, b) => {
      const byPriority =
        (PRIORITY_RANK[a.priority] ?? 2) - (PRIORITY_RANK[b.priority] ?? 2);
      if (byPriority !== 0) return byPriority;
      return a.start - b.start;
    });
}

export function quadrantsFor(tasks) {
  const open = tasks.filter((task) => !isDoneStatus(task.status));
  const urgent = open.filter((task) => task.priority === 'urgent');
  const deep = open.filter(
    (task) => task.priority !== 'urgent' && (task.deepMinutes || 0) >= 60,
  );
  const later = open.filter(
    (task) => task.priority !== 'urgent' && (task.deepMinutes || 0) < 60,
  );
  const closed = tasks.filter((task) => isDoneStatus(task.status));

  return [
    {
      key: 'do',
      label: 'Do First',
      hint: 'Urgent & important',
      items: urgent,
    },
    {
      key: 'schedule',
      label: 'Schedule',
      hint: 'Important, not urgent',
      items: deep,
    },
    {
      key: 'delegate',
      label: 'Delegate',
      hint: 'Urgent, already closed',
      items: closed,
    },
    {
      key: 'later',
      label: 'Later',
      hint: 'Light or optional',
      items: later,
    },
  ];
}

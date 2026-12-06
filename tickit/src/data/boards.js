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
      return (a.start ?? 0) - (b.start ?? 0);
    });
}

export function quadrantsFor(tasks, todayOrdinal) {
  const open = tasks.filter((task) => !isDoneStatus(task.status));
  const groups = { do: [], schedule: [], delegate: [], later: [] };

  for (const task of open) {
    const chosenQuadrant = task.metadata?.eisenhower_quadrant;
    if (Object.prototype.hasOwnProperty.call(groups, chosenQuadrant)) {
      groups[chosenQuadrant].push(task);
      continue;
    }

    const important = task.priority === 'urgent' || task.priority === 'high';
    const urgent =
      task.priority === 'urgent' ||
      (task.ordinal != null && task.ordinal <= todayOrdinal);

    if (important && urgent) groups.do.push(task);
    else if (important) groups.schedule.push(task);
    else if (urgent) groups.delegate.push(task);
    else groups.later.push(task);
  }

  return [
    { key: 'do', label: 'Do First', hint: 'Urgent & important', items: groups.do },
    { key: 'schedule', label: 'Schedule', hint: 'Important, not urgent', items: groups.schedule },
    { key: 'delegate', label: 'Delegate', hint: 'Urgent, not important', items: groups.delegate },
    { key: 'later', label: 'Later', hint: 'Neither urgent nor important', items: groups.later },
  ];
}

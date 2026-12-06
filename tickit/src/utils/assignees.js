import { initialsFor } from './initials';

/**
 * Replace the placeholder people on a task with the initials of the member it
 * is actually assigned to.
 *
 * Cards already render `people` as an avatar stack, and real workspace tasks
 * carry an `assigneeId` but no names. Resolving here keeps every card component
 * unchanged, and demo seeds (which have no assignee) keep their sample people.
 */
export function withAssigneeInitials(tasks, members) {
  if (!tasks?.length || !members?.length) return tasks;

  const byId = new Map(members.map((member) => [member.id, member]));

  return tasks.map((task) => {
    if (!task.assigneeId) return task;

    const member = byId.get(task.assigneeId);
    if (!member) return task;

    return {
      ...task,
      people: [initialsFor(member.name)],
      extraPeople: 0,
      peopleLabel: member.name,
    };
  });
}

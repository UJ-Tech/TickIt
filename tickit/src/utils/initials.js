/** Two-letter avatar label for a person, e.g. "Ada Lovelace" -> "AL". */
export function initialsFor(name) {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (parts.length === 0) return '?';

  return parts
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');
}

// "See all" on My class opens the list of learners; words still in its search
// field from before would hide some of them.
const listeners = new Set<() => void>();

export function showEverybody() {
  listeners.forEach(listener => listener());
}

export function onShowEverybody(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

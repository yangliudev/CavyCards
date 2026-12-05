import { useIsFocused, useRootNavigationState } from 'expo-router';

/** The parts of a navigation state this needs, full or partial. */
interface NavState {
  index?: number;
  routes: readonly { name: string; state?: NavState }[];
}

/** The state of the navigator inside the route named `name`, wherever it's nested. */
function findNested(state: NavState | undefined, name: string): NavState | undefined {
  for (const route of state?.routes ?? []) {
    if (route.name === name) return route.state;
    const found = findNested(route.state, name);
    if (found) return found;
  }
  return undefined;
}

/**
 * Whether the tab named `name` is the one picked in the tab bar. Unlike
 * `useIsFocused`, it stays true while a modal opened from the tab covers it,
 * so a tab mounted only while it shows keeps its state under its own modals.
 */
export function useTabSelected(name: string): boolean {
  const focused = useIsFocused();
  const tabs = findNested(useRootNavigationState() as NavState | undefined, '(tabs)');
  if (!tabs || tabs.index === undefined) return focused;
  return tabs.routes[tabs.index]?.name === name;
}

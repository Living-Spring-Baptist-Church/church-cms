import { SHELL_COPY } from "@core/copy/shell.copy";
import type { NavigationModule } from "@core/types/navigation.types";
import { AppNavItem } from "@features/shell/components/app-nav-item/app-nav-item";

type AppNavProps = {
  /** Already filtered to the modules the signed-in roles may use, in menu order. */
  modules: readonly NavigationModule[];
};

/** The main navigation in the desktop and tablet sidebar. Scrolls on its own when the list is long, with a thin navy scrollbar. */
export function AppNav({ modules }: AppNavProps) {
  return (
    <nav
      aria-label={SHELL_COPY.mainNavLabel}
      className="scrollbar-sidebar min-h-0 flex-1 overflow-y-auto px-3 py-2"
    >
      <ul className="flex flex-col gap-1">
        {modules.map((module) => (
          <li key={module.id}>
            <AppNavItem module={module} placement="sidebar" />
          </li>
        ))}
      </ul>
    </nav>
  );
}

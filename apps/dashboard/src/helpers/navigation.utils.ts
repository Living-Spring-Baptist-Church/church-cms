import { ROUTES } from "@core/data/routes.data";
import { TAB_BAR_MODULE_LIMIT } from "@core/data/shell.data";
import type { NavigationModule, TabBarModules } from "@core/types/navigation.types";

/** A module is current when the path is its route or sits under it. Home matches only itself. */
export function isRouteActive(pathname: string, href: string): boolean {
  if (pathname === href) {
    return true;
  }
  return href !== ROUTES.home && pathname.startsWith(`${href}/`);
}

/** The first modules in menu order fill the phone tab bar; every other module goes in the More sheet. */
export function splitTabBarModules(
  modules: readonly NavigationModule[],
  limit: number = TAB_BAR_MODULE_LIMIT,
): TabBarModules {
  return { primary: modules.slice(0, limit), overflow: modules.slice(limit) };
}

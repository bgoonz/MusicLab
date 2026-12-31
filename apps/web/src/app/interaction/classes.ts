/**
 * Class names for a component with a CSS module: `const c = classes(styles)`, then
 * `className={c("card", open && "open", "muted")}`. Each name found in the module becomes its
 * scoped name; anything else passes through unchanged, so the shared utilities in global.css
 * ("muted", "row", "page"…) and names already scoped by another component keep working.
 */
export function classes(...modules: Readonly<Record<string, string>>[]) {
  return (...names: (string | false | null | undefined)[]) =>
    names
      .filter((name): name is string => Boolean(name))
      .join(" ")
      .split(/\s+/)
      .filter(Boolean)
      .map((name) => {
        for (const module of modules) {
          const scoped = module[name];
          if (scoped) return scoped;
        }
        return name;
      })
      .join(" ");
}

/**
 * A stand-in for something `get` doesn't have yet: everything asked of it goes to the real one once there.
 * Until then it can be passed around, copied and bound, which is all a tool does with a part it never uses.
 */
export function standIn<T extends object>(
  name: string,
  type: "object" | "function",
  get: () => T | undefined,
  /** What already has its answer: lab.parts before any part is made. */
  meanwhile?: Partial<T>,
): T {
  const real = () => {
    const value = get();
    if (value) return value;
    throw new Error(`${name} is still loading. Try again in a moment.`);
  };
  const target = (type === "function" ? () => {} : {}) as T;
  return new Proxy(target, {
    get(own, key) {
      const value = get();
      if (value) {
        const found: unknown = Reflect.get(value, key);
        return found;
      }
      // What copying, printing, binding or awaiting a value asks of it.
      if (typeof key === "symbol" || key === "then" || key === "toJSON")
        return undefined;
      if (type === "function") return Reflect.get(own, key) as unknown;
      if (meanwhile && key in meanwhile)
        return Reflect.get(meanwhile, key) as unknown;
      return Reflect.get(real(), key) as unknown;
    },
    set: (_own, key, value) => Reflect.set(real(), key, value),
    has: (_own, key) => Reflect.has(get() ?? target, key),
    ownKeys: () => Reflect.ownKeys(get() ?? target),
    getOwnPropertyDescriptor(_own, key) {
      const found = Reflect.getOwnPropertyDescriptor(get() ?? target, key);
      // A proxy may only report what its own target can change, and this target is empty.
      return found && { ...found, configurable: true };
    },
    apply: (_own, self, args) =>
      Reflect.apply(real() as (...a: unknown[]) => unknown, self, args),
  });
}


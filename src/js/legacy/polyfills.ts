// Built-ins that sendspin-js and its dependencies use without a feature check and
// that Chrome 62 to 79 can lack.

// Added in Chrome 71
if (typeof globalThis === "undefined") {
  Object.defineProperty(window, "globalThis", { value: window });
}

// Added in Chrome 73
if (typeof Object.fromEntries !== "function") {
  Object.fromEntries = <T>(entries: Iterable<readonly [PropertyKey, T]>) => {
    const result: Record<PropertyKey, T> = {};
    for (const [key, value] of entries) {
      result[key] = value;
    }
    return result;
  };
}

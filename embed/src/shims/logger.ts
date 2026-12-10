// Browser logger replacing the upstream pino/node:fs logger.
/* eslint-disable no-console */
type Loggable = unknown;

export const logMessage = {
  debug: (..._args: Loggable[]) => undefined,
  info: (..._args: Loggable[]) => undefined,
  warn: (...args: Loggable[]) => console.warn("[gcforms]", ...args),
  error: (...args: Loggable[]) => console.error("[gcforms]", ...args),
};

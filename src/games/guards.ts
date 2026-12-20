/** Type guards shared by the card sync modules, which validate API responses at the boundary. */
export const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
export const isString = (v: unknown): v is string => typeof v === 'string';
export const isNumber = (v: unknown): v is number => typeof v === 'number';
export const isStringArray = (v: unknown): v is string[] => Array.isArray(v) && v.every(isString);
export const isOptional = <T>(
  v: unknown,
  check: (x: unknown) => x is T,
): v is T | null | undefined => v === undefined || v === null || check(v);

export const sleep = (ms: number): Promise<void> =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

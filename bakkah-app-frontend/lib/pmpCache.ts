const cache = new Map<string, any>();

export const pmpCache = {
    get: <T>(key: string): T | undefined => cache.get(key),
    set: (key: string, value: any) => cache.set(key, value),
    has: (key: string) => cache.has(key),
    invalidate: (key: string) => cache.delete(key),
    clear: () => cache.clear(),
};
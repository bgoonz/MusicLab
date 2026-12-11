

const DAY = 86_400_000;
export const since = (days: number) => Date.now() - days * DAY;

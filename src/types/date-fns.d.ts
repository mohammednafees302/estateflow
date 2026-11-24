declare module 'date-fns' {
  export function format(date: Date | number, formatStr: string): string
  export function formatDistanceToNow(date: Date | number, options?: { addSuffix?: boolean }): string
  export function isAfter(date: Date | number, dateToCompare: Date | number): boolean
  export function parseISO(argument: string): Date
}

export function sum(list: readonly number[]): number
export function sum<Item>(list: readonly Item[], of: (one: Item) => number): number
export function mean(list: readonly number[]): number
export function middle(list: readonly number[]): number

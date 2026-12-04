/**
 * Minimal `expect` adapter over node:assert for contract tests that were
 * written against the vitest matcher API. The repository runs tests with
 * `node --import tsx --test`; vitest is not a dependency, so files importing
 * it failed at module resolution and their assertions never executed.
 *
 * Only the matchers those contracts use are implemented. An unknown matcher
 * is a TypeError, never a silent pass.
 */
import assert from "node:assert/strict";

type Matchers = {
  toBe(expected: unknown): void;
  toEqual(expected: unknown): void;
  toContain(expected: unknown): void;
  toMatch(expected: RegExp | string): void;
  toHaveLength(expected: number): void;
  toBeDefined(): void;
  toBeTruthy(): void;
  toBeGreaterThan(expected: number): void;
  toBeGreaterThanOrEqual(expected: number): void;
  toBeLessThanOrEqual(expected: number): void;
};

function contains(actual: unknown, expected: unknown): boolean {
  if (typeof actual === "string") {
    assert.equal(typeof expected, "string", "toContain on a string requires a string");
    return actual.includes(expected as string);
  }
  if (Array.isArray(actual)) return actual.includes(expected);
  throw new TypeError(`toContain requires a string or array, received ${typeof actual}`);
}

function matches(actual: unknown, expected: RegExp | string): boolean {
  assert.equal(typeof actual, "string", "toMatch requires a string");
  return typeof expected === "string" ? (actual as string).includes(expected) : expected.test(actual as string);
}

function numeric(actual: unknown): number {
  assert.equal(typeof actual, "number", "numeric matcher requires a number");
  return actual as number;
}

function lengthOf(actual: unknown): number {
  const length = (actual as { length?: unknown } | null | undefined)?.length;
  assert.equal(typeof length, "number", "toHaveLength requires a value with a numeric length");
  return length as number;
}

export function expect(actual: unknown): Matchers & { not: Matchers } {
  const positive: Matchers = {
    toBe: (expected) => assert.ok(Object.is(actual, expected), `expected ${String(actual)} to be ${String(expected)}`),
    toEqual: (expected) => assert.deepStrictEqual(actual, expected),
    toContain: (expected) => assert.ok(contains(actual, expected), `expected value to contain ${JSON.stringify(expected)}`),
    toMatch: (expected) => assert.ok(matches(actual, expected), `expected value to match ${String(expected)}`),
    toHaveLength: (expected) => assert.equal(lengthOf(actual), expected),
    toBeDefined: () => assert.notEqual(actual, undefined),
    toBeTruthy: () => assert.ok(actual),
    toBeGreaterThan: (expected) => assert.ok(numeric(actual) > expected, `expected ${actual} > ${expected}`),
    toBeGreaterThanOrEqual: (expected) => assert.ok(numeric(actual) >= expected, `expected ${actual} >= ${expected}`),
    toBeLessThanOrEqual: (expected) => assert.ok(numeric(actual) <= expected, `expected ${actual} <= ${expected}`),
  };
  const negative: Matchers = {
    toBe: (expected) => assert.ok(!Object.is(actual, expected), `expected ${String(actual)} not to be ${String(expected)}`),
    toEqual: (expected) => assert.notDeepStrictEqual(actual, expected),
    toContain: (expected) => assert.ok(!contains(actual, expected), `expected value not to contain ${JSON.stringify(expected)}`),
    toMatch: (expected) => assert.ok(!matches(actual, expected), `expected value not to match ${String(expected)}`),
    toHaveLength: (expected) => assert.notEqual(lengthOf(actual), expected),
    toBeDefined: () => assert.equal(actual, undefined),
    toBeTruthy: () => assert.ok(!actual),
    toBeGreaterThan: (expected) => assert.ok(!(numeric(actual) > expected)),
    toBeGreaterThanOrEqual: (expected) => assert.ok(!(numeric(actual) >= expected)),
    toBeLessThanOrEqual: (expected) => assert.ok(!(numeric(actual) <= expected)),
  };
  return { ...positive, not: negative };
}

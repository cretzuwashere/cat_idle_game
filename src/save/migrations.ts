// MIGRATIONS[n] turns a version n state into version n + 1. Never edit one that has shipped.
// Raise VERSION only when an old save would not load correctly without help; sanitize() already fills new fields.
// Each released version keeps a fixture in tests/fixtures/saves/ (tests/save/make-fixture.ts writes it).
export type Migration = (state: unknown) => unknown;
export const VERSION = 1;
export const MIGRATIONS: Record<number, Migration> = {};

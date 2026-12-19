// Single source of truth: the root package.json version, bumped with each
// commit that changes shipped code (see AGENTS.md, "Versioning").
// eslint-disable-next-line @nx/enforce-module-boundaries -- the root package.json is not a lib
export { version as APP_VERSION } from '../../../../../package.json';

# 0001: Monorepo with npm workspaces

## Status

Accepted

## Context

The project has a React web app, a mock Node server, end-to-end tests, and a shared API contract. Splitting those into separate repositories would make it harder to keep frontend types, backend payloads, and tests aligned.

## Decision

Use a single npm-workspaces monorepo with `apps/web`, `apps/server`, `packages/shared`, and `packages/config`. The shared package owns zod schemas and inferred types that both the server and frontend consume.

## Why

One repo gives us one install, one lockfile, one typecheck command, and atomic changes across the contract boundary. Sharing types means a data-shape change breaks the build instead of drifting between frontend and mock backend.

## Tradeoff

This adds upfront monorepo setup and requires workspace-aware scripts, but it buys a single source of truth for the API contract and simpler cross-package refactors.

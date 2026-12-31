# 0002. zustand for the state

Status: accepted

## Context

The screens share the user data, the card databases and the route. The state is small and changes from many places.

## Decision

Use one zustand store (`src/store/store.ts`) with the actions that change the data. Persist one `PersistedState` object, saved after changes.

## Consequences

No reducers or providers; components subscribe to what they need. The save logic is in one place. The store file is large because it holds every action.

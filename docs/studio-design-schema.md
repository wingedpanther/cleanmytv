# CleanMyTV Studio: design document foundation

Status: schema foundation, version 1.

## Purpose

Studio edits a renderer-neutral document. The Electron/React editor and Android/Compose renderer consume the same document structure; neither owns a separate set of layout values.

## Coordinate system

- The document has a logical viewport, initially 1920 × 1080.
- Node transforms are expressed in logical pixels relative to the parent container.
- Android scales the viewport uniformly to the available TV content area and applies safe-area policy at the root.
- A node's z-index determines paint order among siblings.
- Opacity is normalized to 0..1.

## Node model

Version 1 defines container, text, shape, image, icon, app, clock, weather and progress nodes. Containers can hold nested nodes. Node IDs are unique across the document.

Shared node properties include visibility, locking, transform, fill, effects, animation definitions and interaction-state overrides.

## Rendering contract

The schema is intentionally independent of CSS and Android-specific classes. React and Compose map the same semantic values to their native drawing APIs. Unsupported effects must be reported or rendered using a documented fallback; they must not silently mutate the saved document.

The first Android renderer milestone should support:
1. Container positioning and clipping.
2. Solid fills and gradients.
3. Text typography and alignment.
4. Basic shapes, borders, rounded corners and opacity.
5. Image assets with fit/fill/stretch modes.

Interactive app launch, D-pad focus, live clock/weather data and animation triggers follow after static rendering parity is verified.

## Validation and compatibility

- schemaVersion is mandatory.
- Unknown schema versions are rejected.
- IDs must be unique and stable.
- Node count and nesting depth are bounded on both platforms.
- Existing HomeConfig remains the active launcher configuration until the new renderer can pass parity checks. Migration is explicit and reversible.
- The Studio document is not written into the legacy HomeConfig JSON.

## Current implementation boundary

This commit adds the TypeScript document contract, TypeScript validation, and an Android JSON parser/model. It does not yet connect the document to the ADB provider or draw it on screen. That separation is deliberate: first agree on the wire format and make both sides parse the same data, then add transport and rendering.

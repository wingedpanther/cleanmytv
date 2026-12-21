# CleanMyTV Studio: design document foundation

Status: schema foundation, version 1.

## Purpose

Studio edits a renderer-neutral document. The Electron/React editor and Android/Compose renderer consume the same document structure; neither owns a separate set of layout values.

## Coordinate system

- The document has a logical viewport, initially 1920 × 1080.
- Node transforms are expressed in logical pixels relative to the parent container.
- Android scales the viewport uniformly to fit the available TV content area and centers it; unusual aspect ratios receive letterboxing rather than distorted elements.
- The current renderer does not yet apply a configurable safe area.
- A node's z-index determines paint order among siblings.
- Opacity is normalized to 0..1.

## Node model

Version 1 defines container, text, shape, image, icon, app, clock, weather and progress nodes. Containers can hold nested nodes. Node IDs are unique across the document.

Shared node properties include visibility, locking, transform, fill, effects, animation definitions and interaction-state overrides.

## Rendering contract

The schema is intentionally independent of CSS and Android-specific classes. React and Compose map the same semantic values to their native drawing APIs. Unsupported effects must be reported or rendered using a documented fallback; they must not silently mutate the saved document.

The first Android renderer milestone currently supports:
1. Root viewport scaling, centering and z-ordered node placement.
2. Solid fills, linear/radial gradients, and solid-paint opacity.
3. Text typography basics and alignment.
4. Rectangles, rounded rectangles, ellipses, borders, opacity, and basic shadows.
5. A basic progress bar.

Images, asset decoding, true blur, shadow spread/offset, gradient angle parity, nested layout modes, animations, and interactive app/clock/weather nodes are not implemented yet. Unsupported node types are retained by the parser but are not drawn.

Interactive app launch, D-pad focus, live clock/weather data and animation triggers follow after static rendering parity is verified.

## Validation and compatibility

- schemaVersion is mandatory.
- Unknown schema versions are rejected.
- IDs must be unique and stable.
- Node count and nesting depth are bounded on both platforms.
- The desktop validator checks node-specific required fields, transforms, paints and gradient stops, typography, effects, animation timing/keyframes, interaction states, unique asset IDs, and asset references before an upload begins.
- Android parses and validates the document again before committing it to the atomic private store.
- Existing HomeConfig remains the active launcher configuration until the new renderer can pass parity checks. Migration is explicit and reversible.
- The Studio document is not written into the legacy HomeConfig JSON.

## Current implementation boundary

The TypeScript contract and validator, Android parser, atomic private document store, chunked ADB upload/download commands, Electron IPC methods, and first desktop Studio screen are now present on the `studio-foundation` branch. The Compose renderer is implemented as a standalone composable but is not yet selected by Home. This is deliberate: the next milestone is runtime integration behind an explicit feature switch, followed by asset transport and broader rendering parity. Existing HomeConfig remains independent and unchanged.

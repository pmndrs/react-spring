---
'@react-spring/shared': patch
---

Report the window size as soon as `useResize` mounts without a `container`, instead of staying at 0 until the first `resize` event.

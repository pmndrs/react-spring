---
'@react-spring/shared': patch
---

Report the current window size as soon as a resize callback subscribes, so `useResize` without a container no longer stays at 0 until the window is resized.

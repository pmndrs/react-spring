---
'@react-spring/shared': patch
---

Make every easing curve return exactly `0` at `0` and `1` at `1`. `easeInSine(1)`, `easeInBack(1)` and `easeOutBack(0)` were off by a rounding error, and `easeInOutSine(0)` and `easeInOutBack(0)` returned `-0`.

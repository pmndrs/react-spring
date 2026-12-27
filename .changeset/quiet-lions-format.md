---
'@react-spring/core': patch
---

fix(core): render a `to()` string as returned on first render. Parts that looked like a color, such as `tan` or `#1005`, were rewritten to `rgba(…)` until the value changed.

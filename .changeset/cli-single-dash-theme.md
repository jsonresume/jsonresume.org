---
'resume-cli': patch
---

`-theme .` now works like `--theme .` (it was read as `-t heme`), and a theme path that doesn't exist says so instead of suggesting `npm install jsonresume-theme-.`

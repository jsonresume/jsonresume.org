---
'resume-cli': patch
---

`resume init` with the name or email left blank (or without a terminal) keeps the sample's values instead of writing empty strings, so `resume validate` passes on a fresh resume.json. `resume themes` suggests `--theme even`, the default, rather than the alphabetically first theme.

---
'@jsonresume/jsonresume-theme-professional': patch
---

Renders sparse resumes instead of throwing: a resume without `basics.profiles` (e.g. a name only) failed with "Cannot read properties of undefined (reading 'find')", and one without `basics` failed on the page title. Missing or `null` sections are skipped. Full resumes render byte-for-byte the same.

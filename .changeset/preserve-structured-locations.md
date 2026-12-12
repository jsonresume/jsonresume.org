---
'resume-cli': minor
---

Themes can export `supportsStructuredLocations = true` alongside `render` to receive structured work, education, and volunteer locations in the same form as the profile location. This lets themes localize country names consistently across sections. The CLI continues to format structured entry locations as strings for other themes and emits a deprecation warning on first use of that fallback.

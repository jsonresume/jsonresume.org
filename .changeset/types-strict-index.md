---
'@jsonresume/types': patch
---

The type definitions compile under `strict` without `skipLibCheck`: `PublicationItem.identifiers` (`doi`, `isbn`, `arxiv` and any other scheme) failed with TS2411 because its index signature didn't allow `undefined`.

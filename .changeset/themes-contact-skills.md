---
'jsonresume-theme-berlin-grid': patch
'jsonresume-theme-californian-warm': patch
'jsonresume-theme-french-atelier': patch
'jsonresume-theme-london-bureau': patch
'jsonresume-theme-pacific-horizon': patch
'jsonresume-theme-sidebar': patch
'jsonresume-theme-reference': patch
'@jsonresume/jsonresume-theme-professional': patch
---

berlin-grid, californian-warm, french-atelier, london-bureau and pacific-horizon show the contact line again (email, phone, website, location, profiles): they passed `ContactInfo` the fields one by one and it reads `basics`. sidebar shows a skill without keywords by its name, and reference an interest without keywords. professional shows the label under the name, and a location without a city.

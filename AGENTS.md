Whenever Bread and Bolts changes, update README.md in the same change to keep its gameplay, game logic, and story accurate.

Work through git: a push to `main` that passes the checks goes live. Run `npm run check` before pushing. New code is strict TypeScript that Node can run as it is, so only use types that can be erased.

The road on the menu's map ([way-home.svg](src/way-home.svg)) runs through the middle of every dot, the four places, and ends at Home, a small house. All four circles are the same size. Its dashes stop 8 map units short of each circle's rim and of the house's roof, the same space on both sides, and never touch or cross a circle. Dashes are 15 units long and evenly spaced between two dots, with one arrow halfway. When a place is added or moved, bend the road to it and lay the dashes again. `npm test` checks this.

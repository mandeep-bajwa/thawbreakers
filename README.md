# Thawbreakers

An original dig-and-dash platform game for one to six players, in the browser.

Melt holes in ice floors, grab every ember, trap the frost creatures before the ice refreezes, and climb out.

- **Expedition:** 50 co-op levels in five biomes, then endless generated ones
- **Ember Rush:** most embers in 2:30, solo or in two teams
- **Frostbite:** one player is frozen and hunts the rest

One player hosts and shares a five letter code or link. The host's browser runs the match, so the host needs to keep the page open.

The published game is one file, `index.html`, built from `src/` with `node build.mjs`. Player connections use [PeerJS](https://peerjs.com) (MIT license), which is included in the file.

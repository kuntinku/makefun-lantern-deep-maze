// BRAMBLELIGHT — level table and garden palettes.
'use strict';
const VIEW_W = 1280, VIEW_H = 720, SIDE_W = 384, MAZE_W = VIEW_W - SIDE_W;
const LEVELS = [
  { name: 'First Hedge',    cells: [11, 8],  sentries: 1, seeds: 6,  oil: 2, shears: 1, loops: 2,  portals: 0,
    pal: { hedgeTop: '#4d9b47', hedgeSide: '#2c6330', leaf: '#6fbf5e', flower: '#ff8fb2', pathA: '#f3e5c3', pathB: '#ecd9ae', grout: '#cbb483', sky: '#bfe8ff' } },
  { name: 'Rose Walk',      cells: [12, 9],  sentries: 2, seeds: 7,  oil: 2, shears: 1, loops: 3,  portals: 0,
    pal: { hedgeTop: '#3f9455', hedgeSide: '#245c38', leaf: '#63b877', flower: '#ff6b81', pathA: '#f6e8c8', pathB: '#eedcae', grout: '#cdb586', sky: '#c4ecff' } },
  { name: 'Sunseed Court',  cells: [13, 10], sentries: 3, seeds: 9,  oil: 3, shears: 2, loops: 4,  portals: 0,
    pal: { hedgeTop: '#57a83e', hedgeSide: '#33691f', leaf: '#7cc653', flower: '#ffd23e', pathA: '#f7e9c4', pathB: '#f0dcab', grout: '#d0b87e', sky: '#ffe9a8' } },
  { name: 'Hornet Hollow',  cells: [14, 10], sentries: 3, seeds: 9,  oil: 3, shears: 2, loops: 5,  portals: 1,
    pal: { hedgeTop: '#2f8f6e', hedgeSide: '#1c5c47', leaf: '#4db38c', flower: '#ffb347', pathA: '#efe3c2', pathB: '#e6d3a4', grout: '#c2aa76', sky: '#b8f0dc' } },
  { name: 'Foxglove Rows',  cells: [15, 11], sentries: 4, seeds: 11, oil: 3, shears: 2, loops: 6,  portals: 1,
    pal: { hedgeTop: '#6a9a3a', hedgeSide: '#42631f', leaf: '#8abb52', flower: '#c084fc', pathA: '#f3e2ba', pathB: '#ead29e', grout: '#c8ab72', sky: '#ffe3c2' } },
  { name: 'The Topiary',    cells: [16, 11], sentries: 4, seeds: 11, oil: 4, shears: 3, loops: 7,  portals: 1,
    pal: { hedgeTop: '#1f7a5c', hedgeSide: '#124f3a', leaf: '#359b78', flower: '#f9a8d4', pathA: '#e9dfc4', pathB: '#ddcfa6', grout: '#b8a678', sky: '#a7e8d8' } },
  { name: 'Dusk Conservatory', cells: [17, 12], sentries: 5, seeds: 13, oil: 4, shears: 3, loops: 8, portals: 2,
    pal: { hedgeTop: '#7c4d9e', hedgeSide: '#4c2a66', leaf: '#9a6bc0', flower: '#fbbf24', pathA: '#e8dcc8', pathB: '#dcc9ac', grout: '#b39a78', sky: '#fbc2a0' } },
  { name: 'Golden Gate Garden', cells: [18, 12], sentries: 6, seeds: 14, oil: 4, shears: 3, loops: 10, portals: 2,
    pal: { hedgeTop: '#b8862b', hedgeSide: '#7a5514', leaf: '#d9a83e', flower: '#fff3c4', pathA: '#f7ecc9', pathB: '#efdcab', grout: '#cdb27c', sky: '#ffe9b0' } },
];
const SCORE = { seed: 250, key: 1000, oil: 150, chalk: 10, level: 2000, heart: 750, timeBonusPerSec: 10 };

// Fourteen days. Each entry is one place on Earth-like terrain, one low sun and one rule that changes how you drive.
// Colours are sRGB. ground.X = [texture, dark, light, metres per tile]. sky.az: sun bearing in radians off the direction of travel (+ = left).
const ROCKS = { k: 'rock', v: 3, asp: true, sink: .28 };
const P = (k, s, r, h, o = {}) => ({ k, s, r, h, ...o });
const boulder = (o = {}) => P('rock', [1.1, 1.75], .95, 1.3, { v: 3, sink: .25, ...o });
export const BIOMES = [
  { id: 'mesa', name: 'Red Mesa', place: 'Sandstone desert', twist: { name: 'Clean light', text: 'Open desert and long sightlines. Learn where the shade falls.' },
    sky: { az: .72, el0: 17, mie: 1.5, mieCol: [1, .93, .82], cum: [.5, 2.6, 1.1, .62], cir: [.55, 1, 1, 0], fog: [5.5e-5, 420], tint: [1, .97, .93] }, wind: [.8, .2, .7],
    terr: { type: 1, hill: [9, .006, .5, 70], mtn: [380, 4200, .00042, 1] }, water: null,
    ground: { A: ['dirt', [.5, .28, .185], [.74, .48, .345], 3.2], B: ['sand', [.55, .31, .2], [.77, .51, .36], 3.4], R: ['strata', [.4, .2, .14], [.73, .43, .3], 13], rock: .2, bump: .7, stripe: .75, patch: .035, avg: [.36, .15, .07] },
    road: { surf: 'asphalt', w: 5.4, c0: [.2, .185, .18], c1: [.42, .385, .37], line: [.86, .62, .2], lines: 1, drift: .5, hill: .8, curv: .62, poles: 1 },
    flora: [{ k: 'sage', sp: 'shrub', n: 210, min: 1.2, max: 170, s: [.45, 1.15], bias: 1.5, cl: .42, o: { leaf0: [.2, .21, .13], leaf1: [.46, .47, .33], leaf2: [.52, .47, .3], fd2: 150 } }, { ...ROCKS, n: 46, min: 2.5, max: 190, s: [.16, 1.5], sb: 5 }, { k: 'juniper', sp: 'broad', n: 4, min: 9, max: 160, s: [.75, 1.25], o: { h: 4.4, rad: .24, sp: .95, b: 6, ls: .95, dens: 3, tile: 0, leaf0: [.13, .18, .09], leaf1: [.33, .4, .21], bark: [.46, .38, .31] } }],
    grass: { h: .42, w: .008, c0: [.42, .31, .18], c1: [.82, .69, .42], c2: [.72, .58, .33], cover: .34, freq: .05, cell: .62, min: .3 },
    obst: { list: [boulder(), boulder({ s: [1.5, 2.3] })] }, dust: [.42, .19, .1], air: { kind: 'dust', n: 500, size: 0.0064, fall: .05, c: [1, .7, .5], a: .5 }, key: 0 },

  { id: 'boreal', name: 'Boreal', place: 'Spruce forest', twist: { name: 'Barcode', text: 'The trees never stop. Steer from one stripe of sun to the next.' },
    sky: { az: .95, el0: 20, mie: 1.1, cum: [.35, 1.9, .9, .8], cir: [.5, 1, 1, 0], fog: [1.7e-4, 130] }, wind: [.5, .5, .5],
    terr: { type: 0, hill: [26, .0042, .9, 95], mtn: [620, 900, .00055, 1] },
    ground: { A: ['litter', [.17, .11, .06], [.42, .29, .16], 2.2], B: ['turf', [.13, .16, .05], [.35, .38, .15], 2.6], R: ['rock', [.23, .22, .2], [.5, .48, .44], 8], rock: .28, patch: .05, avg: [.09, .09, .04] },
    road: { surf: 'asphalt', w: 4.7, c0: [.16, .16, .165], c1: [.36, .36, .355], lines: 2, drift: .3, posts: 40, curv: .78, hill: 1.1 },
    flora: [{ k: 'spruceA', sp: 'spruce', n: 620, min: 3.2, max: 260, s: [.55, 1.35], bias: 1.35, cl: .2, o: { leaf0: [.055, .1, .05], leaf1: [.17, .255, .115], leaf2: [.22, .28, .12], bark: [.4, .3, .23], fd: 42 } }, { k: 'spruceB', sp: 'spruce', n: 130, min: 2.5, max: 150, s: [.18, .6], bias: 1.3, o: { wide: .27, leaf0: [.07, .12, .05], leaf1: [.29, .39, .16], fd: 32 } }, { ...ROCKS, n: 24, min: 1.6, max: 90, s: [.2, 1.1], sb: 4 }, { k: 'fern', sp: 'shrub', n: 130, min: .8, max: 40, s: [.35, .8], cl: .3, o: { leaf0: [.1, .16, .05], leaf1: [.38, .46, .16], tile: 0, fd2: 80 } }],
    grass: { h: .5, w: .008, c0: [.15, .17, .06], c1: [.5, .52, .22], cover: .6, freq: .07, cell: .45, min: .2 },
    obst: { list: [P('log', [3.1, 3.9], .3, .8, { l: .92, yaw: 0, jit: .7, sink: .0 }), boulder({ s: [.9, 1.4] })], gap: 118 }, dust: [.2, .17, .12], air: { kind: 'dust', n: 700, size: 0.0045, fall: .1, c: [1, .95, .7], a: .55 }, key: 2 },

  { id: 'salar', name: 'Salar', place: 'Flooded salt flat', twist: { name: 'Two suns', text: 'Water doubles the light: you charge fast, but wet salt is slick.', charge: 1.35, grip: .78 },
    sky: { az: .38, el0: 11, mie: .7, cum: [.62, 2.3, 1.3, .55], cir: [.75, 1, 1, 0], fog: [2.6e-5, 700], tint: [1, .98, 1] }, wind: [.6, .1, .3],
    terr: { type: 0, hill: [0, .004, .05, 90], mtn: [560, 3600, .00033, 1] }, mirror: true, water: null, my: 0,
    ground: { A: ['salt', [.66, .63, .61], [.94, .92, .9], 7.5], B: ['salt', [.7, .67, .66], [.96, .94, .93], 5], R: ['rock', [.2, .15, .16], [.38, .29, .28], 12], wet: .86, bump: .3, patch: .02, rock: .1, high: 5, avg: [.72, .7, .68] },
    road: { surf: 'salt', w: 7.5, c0: [.42, .38, .35], c1: [.7, .66, .62], lines: 0, flat: true, curv: .5, stretch: 1.3 },
    flora: [{ k: 'cone', n: 20, min: 4, max: 260, s: [.7, 1.5], cl: .5, cf: .02 }],
    obst: { list: [P('cone', [1.0, 1.7], .92, .9), P('cone', [1.3, 2.1], .92, .9)], gap: 92 }, dust: [.8, .8, .8], spray: 1, key: 5 },

  { id: 'basalt', name: 'Black Coast', place: 'Volcanic shoreline', twist: { name: 'Crosswind', text: 'Gusts come off the ocean and shove the car toward the cliffs.', wind: 1 },
    sky: { az: .8, el0: 13, mie: 1.4, cum: [.66, 1.2, 1.2, .7], cir: [.5, 1, 1, 0], fog: [1.1e-4, 160], tint: [.97, 1, 1.03] }, wind: [-.95, -.1, 1.5],
    terr: { type: 4, hill: [6, .008, .7, 60], mtn: [520, 1100, .0007, 1], sea: [-7, -1, 26, 16] }, cliff: 1, water: { y: -7, deep: [.03, .1, .13], shallow: [.12, .27, .28], wave: .55, foam: 1, chop: 1 },
    ground: { A: ['gravel', [.055, .055, .06], [.2, .2, .21], 2.2], B: ['turf', [.17, .2, .07], [.42, .45, .19], 2.6], R: ['lava', [.045, .05, .057], [.15, .155, .16], 9], rock: .24, patch: .02, avg: [.06, .065, .05] },
    road: { surf: 'asphalt', w: 5, c0: [.13, .13, .14], c1: [.31, .31, .32], lines: 2, drift: .32, posts: 32, curv: .75, hill: .55, lift: 2, wet: .4 },
    flora: [{ k: 'basalt', n: 7, min: 4, max: 120, s: [.7, 2.4], sb: 2.5, sink: .2, cl: .45, slope: .8 }, { ...ROCKS, n: 60, min: 2, max: 150, s: [.15, 1.4], sb: 4, wet: 1 }],
    grass: { h: .38, w: .007, c0: [.2, .22, .08], c1: [.62, .62, .3], cover: .55, freq: .025, cell: .42, min: .3 },
    obst: { list: [P('basalt', [.62, .85], 1.7, 2.4, { sink: .1 }), boulder({ s: [1, 1.5] })] }, dust: [.16, .16, .16], air: { kind: 'dust', n: 500, size: 0.0038, fall: .3, c: [1, 1, 1], a: .35 }, key: 3 },

  { id: 'dunes', name: 'Dune Sea', place: 'Great sand desert', twist: { name: 'Drift', text: 'Sand buries the edges of the road. Off the tarmac you lose speed twice as fast.', soft: 2 },
    sky: { az: 1.05, el0: 16, mie: 2.4, mieCol: [1, .88, .7], cum: [0, 2, 1, .7], cir: [.45, 1, 1, 0], fog: [9e-5, 320], tint: [1.03, .97, .9] }, wind: [.9, -.3, 1.1],
    terr: { type: 2, hill: [3, .005, .1, 80], mtn: [0, 3000, .0004, 1] },
    ground: { A: ['sand', [.68, .43, .24], [.93, .69, .44], 4.6], B: ['sand', [.66, .41, .23], [.9, .66, .42], 7], R: ['sand', [.66, .41, .22], [.88, .62, .38], 5], rock: .9, bump: .8, patch: .02, avg: [.5, .27, .12], sparkle: 1 },
    road: { surf: 'asphalt', w: 5.2, c0: [.22, .2, .19], c1: [.44, .41, .38], line: [.9, .88, .8], lines: 2, drift: .6, hill: 1.2, curv: .66 },
    flora: [{ k: 'thorn', sp: 'broad', n: 1.5, min: 9, max: 120, s: [.8, 1.3], slope: .3, o: { h: 6.5, leaf: 0, rad: .3, sp: 1.0, b: 5, bark: [.3, .22, .17], bark2: [.1, .075, .06], fd: 170 } }, { k: 'tuft', sp: 'shrub', n: 20, min: 2, max: 90, s: [.5, 1.1], cl: .5, slope: .25, o: { leaf0: [.42, .36, .18], leaf1: [.8, .7, .42], tile: 3, fd2: 140 } }],
    obst: { list: [boulder({ s: [.9, 1.5] }), P('barrier', [1, 1], .3, .85, { l: 1.45, yaw: 0, jit: .3, sink: .02 })] }, dust: [.66, .42, .22], air: { kind: 'dust', n: 1400, size: 0.0051, fall: .05, c: [1, .75, .5], a: .5 }, key: 7 },

  { id: 'taiga', name: 'Deep Winter', place: 'Snowbound taiga', twist: { name: 'Black ice', text: 'Glazed corners. Brake early, turn once, let it slide.', grip: .6 },
    sky: { az: .6, el0: 9, mie: .8, cum: [.45, 1.6, .8, .8], cir: [.6, 1, 1, 0], fog: [1.6e-4, 150], tint: [.98, 1, 1.03], aurora: 1 }, wind: [.6, .3, .6], snowy: 1,
    terr: { type: 0, hill: [20, .004, .5, 90], mtn: [700, 1000, .0005, 1] },
    ground: { A: ['snow', [.76, .81, .88], [.96, .97, .99], 3.4], B: ['snow', [.8, .84, .9], [.97, .98, 1], 5], R: ['rock', [.2, .2, .21], [.42, .42, .43], 9], C: ['snow', [.8, .84, .9], [.97, .98, 1]], cover: .55, rock: .3, patch: .03, avg: [.7, .74, .82], sparkle: 1 },
    road: { surf: 'snow', w: 4.9, c0: [.7, .75, .82], c1: [.92, .94, .97], lines: 0, drift: .4, posts: 36, curv: .68, hill: .9 },
    flora: [{ k: 'spruceS', sp: 'spruce', n: 420, min: 4, max: 250, s: [.5, 1.25], bias: 1.35, cl: .32, o: { snow: 1, leaf0: [.06, .09, .06], leaf1: [.2, .27, .15], fd: 44 } }, { k: 'spruceT', sp: 'spruce', n: 40, min: 3, max: 120, s: [.16, .45], o: { snow: 1, wide: .26, leaf0: [.06, .09, .06], leaf1: [.22, .28, .16], fd: 40 } }, { ...ROCKS, n: 14, min: 2, max: 110, s: [.3, 1.3], sb: 3, sink: .4, o: { cover: 1 } }],
    grass: { h: .42, w: .007, c0: [.36, .3, .2], c1: [.72, .62, .42], cover: .2, freq: .06, cell: .7, min: .5, snow: .35 },
    obst: { list: [P('log', [3.0, 3.7], .3, .8, { l: .92, yaw: 0, jit: .6, sink: 0 }), P('ice', [.9, 1.5], .95, 1.3, { v: 2, sink: .22 })], gap: 122 }, dust: [.85, .88, .94], air: { kind: 'dust', n: 2200, size: 0.0064, fall: .9, sway: .5, c: [1, 1, 1], a: .8 }, key: 9 },

  { id: 'maple', name: 'Ember Wood', place: 'Autumn hardwoods', twist: { name: 'Leaf fall', text: 'Wet leaves hide the seams of the road. Grip comes and goes.', patchy: .45 },
    sky: { az: .85, el0: 18, mie: 1.4, mieCol: [1, .95, .85], cum: [.42, 1.8, .9, .8], cir: [.55, 1, 1, 0], fog: [1.9e-4, 110], tint: [1.02, .99, .95] }, wind: [.5, .4, .7],
    terr: { type: 0, hill: [20, .005, .8, 90], mtn: [260, 700, .0008, 1] },
    ground: { A: ['litter', [.22, .1, .04], [.62, .32, .1], 1.9], B: ['litter', [.18, .1, .045], [.5, .3, .12], 2.4], R: ['rock', [.22, .2, .18], [.48, .45, .4], 8], rock: .32, patch: .05, avg: [.26, .12, .04] },
    road: { surf: 'asphalt', w: 4.7, c0: [.15, .145, .14], c1: [.34, .33, .32], line: [.85, .64, .2], lines: 1, drift: .55, curv: .8, hill: 1.1, wet: .35 },
    flora: [{ k: 'mapleA', sp: 'broad', n: 170, min: 3.5, max: 220, s: [.75, 1.3], bias: 1.3, cl: .2, o: { h: 13, trunk: .55, low: .28, b: 8, leaf0: [.42, .1, .03], leaf1: [.88, .34, .06], leaf2: [.95, .62, .12], bark: [.4, .35, .3], ls: .82, dens: 4, fd: 75 } }, { k: 'mapleB', sp: 'broad', n: 90, min: 4, max: 200, s: [.6, 1.1], bias: 1.3, cl: .3, cs: 50, o: { h: 12, birch: 1, trunk: .6, low: .25, b: 8, up: .07, sp: .5, rad: .14, leaf0: [.5, .33, .05], leaf1: [.93, .7, .16], leaf2: [.8, .72, .24], bark: [.88, .86, .8], bark2: [.68, .65, .6], ls: .7, dens: 4, fd: 75 } }, { k: 'under', sp: 'shrub', n: 90, min: 1.2, max: 50, s: [.5, 1.2], o: { leaf0: [.3, .12, .04], leaf1: [.75, .4, .12], leaf2: [.55, .5, .18], tile: 1, fd2: 90 } }, { ...ROCKS, n: 18, min: 1.6, max: 80, s: [.2, 1], sb: 4 }],
    grass: { h: .4, w: .008, c0: [.3, .24, .1], c1: [.72, .56, .24], cover: .3, freq: .07, cell: .5, min: .2 },
    obst: { list: [P('log', [2.9, 3.7], .3, .8, { l: .92, yaw: 0, jit: .7, sink: 0 }), boulder({ s: [.9, 1.4] })], gap: 118 }, dust: [.34, .2, .1], air: { kind: 'leaf', n: 420, size: .05, fall: .9, sway: 1.4, c: [.8, .36, .06], a: 1 }, key: 4 },

  { id: 'lava', name: 'Cinder Field', place: 'Live lava plain', twist: { name: 'Ash sky', text: 'Ash clouds drag across the sun. Bank charge while it lasts.', clouds: .85, drain: .9 },
    sky: { az: .5, el0: 14, mie: 2.2, mieCol: [1, .87, .76], cum: [.8, 1.6, 1.5, .6], cir: [.6, 1, 1, 0], fog: [1.5e-4, 260], tint: [1.04, .93, .86] }, wind: [.7, -.5, .9],
    terr: { type: 6, hill: [8, .007, 2.2, 60], mtn: [900, 1700, .00045, 1] },
    ground: { A: ['lava', [.05, .045, .045], [.2, .18, .175], 6], B: ['gravel', [.07, .055, .05], [.24, .19, .17], 2.6], R: ['lava', [.06, .05, .05], [.23, .19, .18], 10], rock: .35, bump: 1.25, patch: .03, avg: [.045, .038, .036], glow: 1 },
    road: { surf: 'dirt', w: 5.3, c0: [.13, .115, .11], c1: [.32, .28, .26], lines: 0, drift: .4, curv: .72, hill: .9 },
    flora: [{ ...ROCKS, n: 120, min: 1.8, max: 170, s: [.2, 2.1], sb: 4, slope: 1, o: { col: ['lava', [.05, .045, .045], [.2, .18, .17]], cover: 0, glow: .5 } }, { k: 'snag', sp: 'broad', n: 2.2, min: 8, max: 130, s: [.7, 1.2], o: { h: 7, leaf: 0, rad: .22, sp: .8, bark: [.13, .11, .1], bark2: [.04, .035, .035], fd: 170 } }],
    obst: { list: [boulder({ o: 0 }), boulder({ s: [1.4, 2.1] })] }, dust: [.16, .13, .12], air: { kind: 'dust', n: 1500, size: 0.0070, fall: .35, sway: 1, c: [.5, .45, .42], a: .8, glow: 1 }, key: 10 },

  { id: 'savanna', name: 'Savanna', place: 'Acacia grassland', twist: { name: 'Fast sunset', text: 'Near the equator the sun drops like a stone. Spend early.', sunset: 1.18 },
    sky: { az: .55, el0: 19, mie: 2, mieCol: [1, .92, .78], cum: [.52, 1.7, 1.3, .62], cir: [.5, 1, 1, 0], fog: [1e-4, 260], tint: [1.03, .98, .9] }, wind: [.7, .4, .9],
    terr: { type: 0, hill: [8, .003, .4, 90], mtn: [420, 2600, .0004, 1] },
    ground: { A: ['dirt', [.46, .28, .16], [.74, .52, .32], 3], B: ['turf', [.42, .33, .15], [.76, .62, .32], 2.7], R: ['rock', [.33, .24, .18], [.6, .47, .36], 8], rock: .3, patch: .04, avg: [.36, .24, .1] },
    road: { surf: 'dirt', w: 5.4, c0: [.46, .27, .16], c1: [.73, .5, .32], lines: 0, drift: .42, curv: .62, hill: .8 },
    flora: [{ k: 'acacia', n: 9, min: 5, max: 230, s: [.75, 1.35], bias: 1.3, o: { leaf0: [.17, .19, .07], leaf1: [.45, .47, .19], bark: [.4, .33, .26], fd: 95 } }, { k: 'bush', sp: 'shrub', n: 60, min: 2, max: 150, s: [.7, 1.9], cl: .48, o: { leaf0: [.2, .2, .08], leaf1: [.5, .48, .22], tile: 2, fd2: 140 } }, { k: 'mound', n: 2.5, min: 4, max: 120, s: [.6, 1.3] }],
    grass: { h: 1.0, w: .009, c0: [.46, .34, .15], c1: [.9, .74, .4], c2: [.8, .62, .3], cover: .82, freq: .03, cell: .46, min: .25, ear: .6 },
    obst: { list: [P('mound', [.75, 1.05], .85, 2), boulder({ s: [1, 1.6] })] }, dust: [.55, .33, .18], air: { kind: 'dust', n: 800, size: 0.0048, fall: .05, c: [1, .85, .55], a: .5 }, key: 2 },

  { id: 'karst', name: 'Jade Karst', place: 'Limestone towers', twist: { name: 'Tower shade', text: 'Stone towers blot out the sun for seconds at a time. Save a reserve.', drain: .92 },
    sky: { az: .7, el0: 20, mie: 2.6, mieCol: [1, .96, .9], cum: [.4, 1.5, .9, .7], cir: [.55, 1, 1, 0], fog: [3.2e-4, 95], tint: [1, 1.0, .96] }, wind: [.4, .3, .5],
    terr: { type: 3, hill: [5, .006, .5, 70], mtn: [240, 2200, .0009, 1] },
    ground: { A: ['turf', [.14, .2, .05], [.4, .47, .17], 2.6], B: ['mud', [.26, .19, .11], [.5, .4, .26], 4], R: ['rock', [.27, .27, .23], [.62, .61, .53], 11], C: ['turf', [.09, .15, .04], [.27, .36, .12]], cover: .42, rock: .3, patch: .03, bump: 1.3, avg: [.13, .16, .05], wet: .12, trans: .15, cliffVeg: 1, stripe: .22 }, mirror: false,
    road: { surf: 'asphalt', w: 4.8, c0: [.17, .17, .165], c1: [.38, .38, .36], lines: 2, drift: .22, posts: 0, curv: .78, hill: .6, wet: .45 },
    flora: [{ k: 'bamboo', n: 26, min: 3, max: 120, s: [.65, 1.15], bias: 1.7, cl: .42, slope: .6, o: { leaf0: [.13, .2, .05], leaf1: [.46, .56, .2], leaf2: [.62, .62, .26], fd: 70 } }, { k: 'tree', sp: 'broad', n: 90, min: 7, max: 240, s: [.4, 1.05], slope: 1.1, o: { h: 9, trunk: .5, low: .25, b: 7, leaf0: [.07, .13, .04], leaf1: [.28, .4, .13], ls: 1.0, dens: 4, fd: 60 } }, { k: 'low', sp: 'shrub', n: 120, min: 1, max: 80, s: [.5, 1.6], slope: 1.2, o: { leaf0: [.09, .16, .04], leaf1: [.35, .47, .16], tile: 1, fd2: 90 } }],
    grass: { h: .55, w: .01, c0: [.14, .2, .05], c1: [.48, .58, .2], cover: .7, freq: .05, cell: .45, min: .25 },
    obst: { list: [boulder({ s: [1, 1.7] }), P('barrier', [1, 1], .3, .85, { l: 1.45, yaw: 0, jit: .35, sink: .02 })] }, dust: [.4, .34, .26], air: { kind: 'dust', n: 700, size: 0.0042, fall: .02, c: [1, 1, .8], a: .5 }, key: 5 },

  { id: 'moor', name: 'High Moor', place: 'Heather and lochs', twist: { name: 'Blind crests', text: 'The road lifts and drops away. Shade hides behind every rise.' },
    sky: { az: .9, el0: 14, mie: 1.2, cum: [.72, 1.3, 1.1, .68], cir: [.5, 1, 1, 0], fog: [1.4e-4, 180], tint: [.98, 1, 1.02] }, wind: [-.8, .3, 1.3],
    terr: { type: 0, hill: [30, .0042, 1.1, 90], mtn: [640, 700, .0007, 1] }, water: { y: -9.5, deep: [.03, .06, .08], shallow: [.12, .13, .1], wave: .22, foam: .35, chop: .25 }, mirror: true, my: -9.5,
    ground: { A: ['turf', [.2, .19, .08], [.5, .44, .2], 2.7], B: ['turf', [.17, .12, .1], [.38, .27, .25], 2.3], R: ['rock', [.2, .2, .19], [.46, .45, .43], 9], rock: .2, high: 45, patch: .03, avg: [.15, .12, .06] },
    road: { surf: 'asphalt', w: 4.6, c0: [.17, .17, .175], c1: [.38, .38, .38], lines: 0, drift: .24, posts: 0, curv: .8, hill: 1.9, wet: .3 },
    flora: [{ k: 'heather', sp: 'shrub', n: 900, min: 1, max: 105, s: [.35, .95], flat: .5, cl: .42, cf: .03, o: { leaf0: [.16, .11, .09], leaf1: [.41, .27, .31], leaf2: [.34, .3, .15], tile: 2, fd2: 95 } }, { ...ROCKS, n: 60, min: 1.6, max: 160, s: [.2, 1.5], sb: 4 }, { k: 'slab', n: 1.6, min: 5, max: 70, s: [.8, 1.7], tilt: .2 }, { k: 'pine', sp: 'broad', n: 1.6, min: 12, max: 150, s: [.8, 1.2], o: { h: 9, tile: 0, up: -.03, sp: .9, ls: 1., dens: 5, leaf0: [.07, .11, .05], leaf1: [.25, .33, .15], bark: [.5, .33, .23], fd: 90 } }],
    grass: { h: .5, w: .007, c0: [.24, .2, .09], c1: [.68, .56, .28], c2: [.5, .47, .2], cover: .74, freq: .035, cell: .42, min: .2 },
    obst: { list: [P('slab', [.8, 1.1], .55, 2), boulder({ s: [1, 1.6] })] }, dust: [.3, .26, .2], air: null, key: 7 },

  { id: 'glacier', name: 'Blue Glacier', place: 'Ice canyon', twist: { name: 'Cold cells', text: 'Batteries hate the cold. Charge drains faster; chase every shaft of sun.', drain: 1.3, grip: .74 },
    sky: { az: .42, el0: 18, mie: .6, cum: [.3, 2, .9, .8], cir: [.7, 1, 1, 0], fog: [8e-5, 300], tint: [.96, 1, 1.05], aurora: 1 }, wind: [.5, .2, .7], snowy: 1,
    terr: { type: 5, hill: [4, .01, .7, 30], mtn: [1100, 900, .0005, 1] },
    ground: { A: ['snow', [.76, .83, .9], [.95, .97, 1], 3.4], B: ['ice', [.42, .62, .73], [.8, .91, .96], 6], R: ['ice', [.2, .46, .62], [.68, .87, .95], 13], C: ['snow', [.8, .86, .92], [.97, .98, 1]], cover: .45, rock: .24, bump: .9, stripe: .3, patch: .03, avg: [.6, .72, .82], trans: .3, sparkle: 1 },
    road: { surf: 'ice', w: 5.4, c0: [.3, .5, .6], c1: [.62, .78, .86], lines: 0, drift: .4, curv: .7, hill: .7 },
    flora: [{ k: 'ice', v: 3, n: 34, min: 2.5, max: 110, s: [.4, 2.8], sb: 3, asp: true, sink: .25, slope: .9 }],
    obst: { list: [P('ice', [1.1, 1.8], .95, 1.3, { v: 3, sink: .22 })], gap: 100 }, dust: [.85, .9, .96], air: { kind: 'dust', n: 1200, size: 0.0045, fall: .3, c: [1, 1, 1], a: .7 }, key: 0 },

  { id: 'sonora', name: 'Saguaro', place: 'Cactus desert', twist: { name: 'Narrow road', text: 'Two metres less tarmac, and everything beside it has spines.', },
    sky: { az: .65, el0: 16, mie: 1.7, mieCol: [1, .9, .84], cum: [.58, 2.4, 1.3, .58], cir: [.7, 1, 1, 0], fog: [7e-5, 380], tint: [1.02, .96, .95] }, wind: [.6, -.2, .7],
    terr: { type: 0, hill: [14, .005, 1.1, 80], mtn: [560, 1300, .0006, 1] },
    ground: { A: ['dirt', [.44, .3, .2], [.75, .56, .4], 3], B: ['gravel', [.4, .28, .2], [.72, .56, .43], 2.4], R: ['rock', [.36, .24, .18], [.66, .49, .38], 9], rock: .26, patch: .05, avg: [.33, .21, .13] },
    road: { surf: 'asphalt', w: 4.1, c0: [.2, .19, .185], c1: [.41, .39, .37], line: [.86, .64, .22], lines: 1, drift: .45, curv: .7, hill: 1, poles: -1 },
    flora: [{ k: 'saguaro', n: 14, min: 3.5, max: 200, s: [.45, 1.15], sb: 1, bias: 1.3, tilt: .06 }, { k: 'creosote', sp: 'shrub', n: 150, min: 1.4, max: 150, s: [.6, 1.6], o: { leaf0: [.2, .22, .1], leaf1: [.52, .53, .28], tile: 2, fd2: 130 } }, { k: 'ocotillo', sp: 'shrub', n: 16, min: 3, max: 110, s: [1.4, 2.6], o: { leaf0: [.24, .22, .14], leaf1: [.5, .46, .3], tile: 3, n: 16, fd2: 150 } }, { ...ROCKS, n: 46, min: 2, max: 140, s: [.15, 1.2], sb: 5 }],
    grass: { h: .3, w: .006, c0: [.5, .38, .22], c1: [.86, .74, .48], cover: .3, freq: .06, cell: .6, min: .3 },
    obst: { list: [boulder({ s: [.9, 1.4] }), P('barrier', [1, 1], .3, .85, { l: 1.45, yaw: 0, jit: .4, sink: .02 })] }, dust: [.46, .31, .2], air: { kind: 'dust', n: 500, size: 0.0042, fall: .05, c: [1, .85, .7], a: .5 }, key: 4 },

  { id: 'turbines', name: 'Windfall', place: 'Wheat and turbines', twist: { name: 'Sweeping blades', text: 'Turbine shadows scythe across the road. Time them.' },
    sky: { az: 1.0, el0: 17, mie: 1.7, mieCol: [1, .95, .86], cum: [.6, 1.6, 1.3, .6], cir: [.6, 1, 1, 0], fog: [1.1e-4, 220], tint: [1.02, 1, .95] }, wind: [.8, .5, 1.2],
    terr: { type: 0, hill: [13, .0028, .15, 100], mtn: [120, 3000, .0005, 1] },
    ground: { A: ['turf', [.46, .35, .16], [.8, .65, .35], 2.6], B: ['turf', [.4, .32, .14], [.74, .6, .3], 2.4], R: ['dirt', [.35, .25, .16], [.6, .46, .3], 4], rock: .6, patch: .02, avg: [.42, .31, .13] },
    road: { surf: 'asphalt', w: 4.7, c0: [.19, .188, .185], c1: [.4, .395, .385], lines: 2, drift: .3, curv: .66, hill: 1.3 },
    flora: [{ k: 'turbine', n: 1.15, min: 34, max: 330, s: [.62, .85], bias: 1.2, tilt: 0, slope: .5, face: 1 }, { k: 'bale', n: 5, min: 7, max: 150, s: [.75, .85], cl: .45, tilt: .02, sink: .02 }, { k: 'oak', sp: 'broad', n: 1.6, min: 12, max: 230, s: [.8, 1.3], cl: .42, o: { h: 10, trunk: .5, low: .28, b: 8, leaf0: [.13, .16, .05], leaf1: [.4, .42, .16], ls: 1.05, dens: 5, fd: 90 } }],
    grass: { h: .82, w: .0075, c0: [.5, .37, .16], c1: [.93, .77, .44], c2: [.86, .69, .36], cover: 1.2, freq: .02, cell: .36, min: 1.5, ear: 1 },
    obst: { list: [P('bale', [.8, .95], 1.05, 1.9, { sink: .01 })], gap: 112 }, dust: [.5, .38, .2], air: { kind: 'dust', n: 900, size: 0.0045, fall: .05, c: [1, .85, .5], a: .6 }, key: 9 },
  { id: 'metro', name: 'Downtown', place: 'City at sunset', twist: { name: 'The grid', text: 'The sun sets dead ahead between the towers. Stay out of the building shade.', charge: 1.5 }, city: 'metro', verge: 4.1,
    sky: { az: .035, el0: 36, mie: 3, mieCol: [1, .9, .76], cum: [.36, 2.2, .9, .7], cir: [.7, 1, 1, 0], fog: [4.2e-4, 170], tint: [1.03, .97, .9] }, wind: [.4, .5, .5],
    terr: { type: 0, hill: [0, .004, 0, 60], mtn: [0, 9000, .0004, 1] }, edge: { k: 'curb', h: .15, w: 5.5, c0: [.4, .39, .37], c1: [.58, .56, .53] },
    ground: { A: ['asphalt', [.17, .17, .17], [.33, .32, .31], 2.2], B: ['asphalt', [.24, .235, .23], [.4, .39, .37], 3], R: ['rock', [.3, .3, .3], [.5, .5, .5], 8], rock: .8, patch: .02, avg: [.1, .1, .1] },
    road: { surf: 'asphalt', w: 8.4, c0: [.15, .15, .155], c1: [.33, .33, .335], lines: 1, drift: 0, curv: .26, stretch: 2.8, hill: .5, wet: .32, kmax: .014 },
    flora: [], obst: { list: [P('barrier', [1, 1], .3, .85, { l: 1.45, yaw: 0, jit: .3, sink: .02 }), P('drum', [1, 1.1], .34, 1), P('drum', [1, 1.1], .34, 1)], gap: 96 }, dust: [.3, .29, .28], air: { kind: 'dust', n: 300, size: 0.004, fall: .02, c: [1, .85, .6], a: .4 }, key: 1 },

  { id: 'port', name: 'Container Port', place: 'Working harbour', twist: { name: 'Stacked shade', text: 'Container walls throw long bars of shadow. Hug the quay for light.' }, city: 'port', verge: 3.8,
    sky: { az: .75, el0: 14, mie: 2, mieCol: [1, .93, .82], cum: [.55, 1.8, 1.1, .65], cir: [.6, 1, 1, 0], fog: [1.7e-4, 200], tint: [1, .98, .97] }, wind: [.7, .2, .9],
    terr: { type: 7, hill: [0, .004, 0, 60], mtn: [0, 9000, .0004, 1], sea: [-3.2, -1, 42, 9] }, water: { y: -3.2, deep: [.03, .08, .1], shallow: [.08, .16, .16], wave: .3, foam: .3, chop: .5 }, edge: { k: 'curb', h: .12, w: .5, c0: [.4, .4, .38], c1: [.6, .6, .57] },
    ground: { A: ['asphalt', [.3, .295, .28], [.5, .49, .46], 2.6], B: ['asphalt', [.2, .2, .2], [.38, .375, .36], 3.4], R: ['rock', [.26, .26, .25], [.44, .43, .41], 8], rock: .7, patch: .03, avg: [.17, .17, .16] },
    road: { surf: 'asphalt', w: 6.2, c0: [.2, .2, .2], c1: [.4, .395, .385], line: [.85, .62, .1], lines: 2, drift: 0, curv: .5, stretch: 1.7, hill: .12, wet: .4, kmax: .02 },
    flora: [], obst: { list: [P('barrier', [1, 1], .3, .85, { l: 1.45, yaw: 0, jit: .3, sink: .02 }), P('drum', [1, 1.15], .34, 1)], gap: 96 }, dust: [.35, .33, .3], air: null, key: 6 },

  { id: 'old', name: 'Old Quarter', place: 'Hill town streets', twist: { name: 'Cobbles', text: 'Narrow streets on polished stone. Light only falls where the roofline breaks.', grip: .86, charge: 1.3 }, city: 'old', verge: .75,
    sky: { az: .3, el0: 31, mie: 1.8, mieCol: [1, .92, .8], cum: [.4, 1.8, 1, .7], cir: [.6, 1, 1, 0], fog: [1.6e-4, 200], tint: [1.03, .98, .93] }, wind: [.4, .3, .4],
    terr: { type: 0, hill: [0, .004, 0, 90], mtn: [420, 520, .0007, 1] }, edge: { k: 'curb', h: .11, w: 1.75, c0: [.4, .36, .31], c1: [.6, .55, .48] },
    ground: { A: ['gravel', [.34, .29, .23], [.56, .49, .4], 2.4], B: ['turf', [.2, .22, .1], [.42, .42, .22], 2.6], R: ['rock', [.34, .3, .25], [.6, .54, .45], 9], rock: .3, patch: .03, avg: [.22, .19, .14] },
    road: { surf: 'cobble', w: 5.6, c0: [.24, .225, .21], c1: [.5, .47, .43], lines: 0, drift: 0, curv: .72, stretch: 1.1, hill: 1.3 },
    flora: [{ k: 'cyp', sp: 'spruce', n: 26, min: 26, max: 230, s: [.5, .9], bias: 1.1, o: { wide: .085, leaf0: [.05, .08, .04], leaf1: [.15, .2, .09], fd: 60 } }],
    obst: { list: [P('drum', [1, 1.1], .34, 1), P('barrier', [.8, .8], .3, .85, { l: 1.45, yaw: 0, jit: .3, sink: .02 })], gap: 124 }, dust: [.45, .4, .32], air: { kind: 'dust', n: 350, size: 0.004, fall: .02, c: [1, .9, .7], a: .5 }, key: 3 },
];
// A clear line to follow everywhere: banks thrown up by the plough or grader, marker posts, readable edges.
const by = Object.fromEntries(BIOMES.map(b => [b.id, b])), bank = (id, h, w, tex, c0, c1, o = {}) => by[id].edge = { k: 'bank', h, w, tex, c0, c1, ...o };
bank('salar', .34, 1.5, 'salt', [.74, .71, .68], [.96, .95, .93], { tr: .1 }); bank('taiga', .66, 2.3, 'snow', [.76, .81, .88], [.96, .97, .99], { tr: .25 }); bank('glacier', .5, 2.1, 'snow', [.74, .83, .9], [.95, .97, 1], { tr: .3 });
bank('lava', .3, 1.7, 'gravel', [.1, .085, .08], [.3, .25, .23], { s: 1.6 }); bank('savanna', .17, 1.5, 'dirt', [.44, .26, .15], [.72, .5, .31]); bank('dunes', .3, 2.2, 'sand', [.68, .43, .24], [.92, .68, .43]);
Object.assign(by.salar.road, { w: 6.6, c0: [.3, .25, .21], c1: [.56, .49, .42], posts: 44 }); Object.assign(by.taiga.road, { c0: [.62, .67, .74], posts: 28, drift: .22 }); Object.assign(by.glacier.road, { c0: [.2, .42, .54], c1: [.5, .71, .81], drift: .2, posts: 32 });
Object.assign(by.lava.road, { c0: [.22, .19, .175], c1: [.46, .4, .36], drift: .16, posts: 36 }); Object.assign(by.savanna.road, { drift: .2, posts: 48 }); Object.assign(by.dunes.road, { drift: .34, posts: 40 }); Object.assign(by.moor.road, { lines: 2, posts: 44, drift: .16 }); Object.assign(by.karst.road, { posts: 40, drift: .14 });
Object.assign(by.sonora.road, { drift: .3, posts: 56 }); Object.assign(by.turbines.road, { drift: .18, posts: 48 }); Object.assign(by.maple.road, { drift: .32, posts: 44 }); Object.assign(by.boreal.road, { drift: .2 }); Object.assign(by.basalt.road, { drift: .2 }); by.mesa.road.posts = 56; by.mesa.road.drift = .36;
// Launch day. The first two weeks are fixed; after that the calendar runs on through every place, seeded by date.
for (const b of BIOMES) { b.sky.el0 *= .66; b.sky.az *= .72; b.sky.fog[0] *= .68;  }
export const EPOCH = [2026, 11, 29];
export const dayIndex = (d = new Date()) => Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(...EPOCH)) / 864e5);
export const dayDate = i => new Date(Date.UTC(EPOCH[0], EPOCH[1], EPOCH[2] + i));
export const dayKey = i => 'd' + dayDate(i).toISOString().slice(0, 10).replace(/-/g, '');
const LINE = ['mesa', 'boreal', 'metro', 'salar', 'basalt', 'old', 'dunes', 'taiga', 'port', 'maple', 'lava', 'karst', 'savanna', 'glacier', 'sonora', 'moor', 'turbines'];
export const biomeOf = i => by[LINE[((i % 17) + 17) % 17]];

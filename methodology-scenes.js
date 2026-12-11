// Field diagrams for the game model. Shown with the 11v11 shape (1-4-2-3-1).
// Coordinates: x 0 (left touchline) to 1 (right), y 0 (the goal we attack) to 1 (our goal).
// lines: player numbers joined by a thin line to show a defensive line.
// shapes: lists of player numbers joined as a shaded triangle/polygon (numerical superiority).
// us: Firebirds players by number. them: opponents. arrows: [x1,y1,x2,y2,type] with type pass (solid) | run (dashed movement) | press | drop.
window.SCENES = {
  build: {
    // From the coach's diagram "salida de balón primer tercio": GK → 4 → 2 → 8 → 11, with 5, 3 and 6 moving.
    // Opponent back line and midfield sit one line deeper so only their attackers are in our first third.
    zone: [0.708, 1], label: "Our first third",
    us: { 1: [.503, .968], 5: [.371, .95], 4: [.631, .952], 3: [.057, .844], 2: [.945, .851], 6: [.333, .767], 8: [.658, .76], 10: [.515, .645], 7: [.054, .571], 11: [.96, .567], 9: [.502, .525] },
    them: [[.383, .363], [.642, .36], [.083, .388], [.945, .385], [.335, .527], [.677, .522], [.41, .62], [.13, .765], [.863, .767], [.497, .812], [.5, .02]],
    ball: [.43, .99],
    shapes: [[2, 8, 11]],
    arrows: [[.503, .968, .628, .952, "pass"], [.646, .943, .932, .853, "pass"], [.93, .846, .672, .762, "pass"], [.676, .754, .945, .576, "pass"],
      [.371, .95, .512, .851, "run"], [.057, .844, .387, .847, "run"], [.333, .767, .515, .77, "run"]],
  },
  progress: {
    zone: [0.34, 0.67], label: "Middle third",
    us: { 1: [.5, .9], 5: [.3, .74], 4: [.7, .74], 3: [.1, .56], 2: [.88, .56], 6: [.5, .6], 8: [.34, .48], 10: [.6, .41], 11: [.1, .34], 7: [.9, .36], 9: [.35, .355] },
    them: [[.42, .64], [.6, .64], [.2, .49], [.4, .5], [.6, .5], [.8, .49], [.2, .3], [.4, .27], [.6, .27], [.8, .3], [.5, .04]],
    ball: [.272, .48],
    shapes: [[3, 8, 9, 11]],
    arrows: [[.34, .47, .35, .365, "pass"], [.1, .325, .1, .19, "run"], [.345, .345, .115, .2, "pass"]],
  },
  create: {
    zone: [0.12, 0.34], label: "Final third",
    us: { 1: [.5, .86], 5: [.34, .6], 4: [.66, .6], 3: [.12, .42], 2: [.9, .32], 6: [.5, .46], 8: [.36, .34], 10: [.55, .26], 11: [.18, .2], 7: [.86, .2], 9: [.5, .14] },
    them: [[.22, .15], [.4, .12], [.6, .12], [.78, .15], [.25, .36], [.43, .37], [.6, .37], [.77, .36], [.45, .5], [.6, .5], [.5, .03]],
    ball: [.55, .26],
    arrows: [[.55, .26, .84, .21, "pass"], [.9, .32, .95, .1, "run"], [.5, .14, .4, .06, "run"]],
  },
  finish: {
    zone: [0, 0.17], zoneX: [0.25, 0.75], label: "Penalty box",
    us: { 1: [.5, .86], 5: [.36, .52], 4: [.64, .52], 3: [.14, .34], 2: [.86, .26], 6: [.5, .36], 8: [.5, .175], 10: [.52, .25], 11: [.34, .05], 7: [.92, .1], 9: [.4, .16] },
    them: [[.27, .12], [.5, .085], [.6, .035], [.78, .12], [.3, .2], [.44, .22], [.6, .24], [.72, .24], [.5, .4], [.62, .42], [.5, .015]],
    ball: [.92, .1],
    arrows: [[.92, .1, .46, .06, "pass"], [.4, .16, .42, .065, "run"], [.52, .25, .585, .065, "run"]],
  },
  press: {
    zone: [0, 0.33], label: "Their defensive third",
    them: [[.5, .03], [.3, .12], [.72, .12], [.08, .22], [.92, .22], [.5, .22], [.36, .36], [.64, .36], [.15, .46], [.85, .46], [.5, .55]],
    us: { 9: [.55, .15], 7: [.84, .2], 11: [.26, .24], 10: [.5, .28], 8: [.42, .4], 6: [.62, .4], 2: [.86, .5], 3: [.16, .56], 4: [.6, .64], 5: [.4, .64], 1: [.5, .9] },
    ball: [.72, .12],
    arrows: [[.84, .2, .74, .14, "press"], [.55, .15, .64, .12, "press"], [.26, .24, .3, .16, "run"], [.86, .5, .85, .47, "press"]],
  },
  limit: {
    zone: [0.33, 0.67], label: "Middle third",
    them: [[.5, .1], [.3, .22], [.7, .22], [.1, .34], [.9, .34], [.42, .38], [.6, .36], [.22, .5], [.78, .5], [.5, .52], [.42, .62]],
    us: { 9: [.48, .32], 10: [.56, .42], 11: [.22, .45], 7: [.76, .45], 8: [.42, .52], 6: [.58, .54], 3: [.2, .66], 5: [.4, .68], 4: [.6, .68], 2: [.8, .66], 1: [.5, .9] },
    ball: [.1, .34],
    arrows: [[.22, .45, .13, .37, "press"], [.42, .52, .32, .48, "run"], [.58, .54, .48, .52, "run"], [.48, .32, .3, .25, "run"]],
  },
  concede: {
    zone: [0.5, 0.85], label: "Our half",
    them: [[.5, .2], [.3, .34], [.7, .34], [.12, .5], [.88, .48], [.4, .5], [.6, .5], [.2, .6], [.82, .64], [.5, .66], [.38, .72]],
    us: { 9: [.5, .48], 10: [.52, .58], 11: [.26, .62], 7: [.72, .62], 8: [.42, .68], 6: [.58, .69], 3: [.24, .78], 5: [.42, .8], 4: [.58, .8], 2: [.74, .78], 1: [.5, .94] },
    ball: [.2, .6],
    arrows: [[.5, .38, .5, .47, "drop"], [.52, .5, .52, .57, "drop"], [.72, .54, .72, .61, "drop"], [.26, .62, .22, .61, "press"], [.24, .78, .21, .7, "run"]],
  },
  deny: {
    zone: [0.67, 1], label: "Our defensive third",
    them: [[.5, .3], [.4, .5], [.62, .5], [.18, .6], [.86, .62], [.12, .8], [.42, .8], [.58, .82], [.7, .74], [.5, .66], [.32, .7]],
    us: { 3: [.16, .82], 5: [.42, .87], 4: [.58, .88], 2: [.72, .84], 6: [.5, .78], 8: [.34, .74], 10: [.52, .68], 11: [.24, .72], 7: [.72, .72], 9: [.5, .56], 1: [.5, .96] },
    ball: [.12, .8],
    arrows: [[.16, .82, .13, .82, "press"], [.24, .72, .16, .76, "run"], [.5, .78, .44, .8, "run"]],
  },
  winHigh: {
    zone: [0, 0.33], label: "Ball won in the attacking third",
    us: { 10: [.62, .26], 9: [.5, .18], 11: [.2, .26], 7: [.84, .3], 8: [.42, .38], 6: [.56, .46], 3: [.14, .5], 2: [.86, .5], 5: [.36, .64], 4: [.64, .64], 1: [.5, .88] },
    them: [[.3, .16], [.46, .14], [.66, .2], [.82, .18], [.36, .3], [.56, .32], [.7, .4], [.26, .42], [.5, .56], [.64, .58], [.5, .03]],
    ball: [.62, .26], win: true,
    arrows: [[.62, .26, .56, .1, "pass"], [.5, .18, .56, .08, "run"], [.2, .26, .34, .08, "run"], [.84, .3, .74, .1, "run"]],
  },
  winLow: {
    zone: [0.34, 1], label: "Ball won in the middle or defensive third",
    us: { 6: [.44, .7], 8: [.32, .56], 10: [.6, .46], 9: [.5, .28], 11: [.14, .44], 7: [.86, .44], 3: [.1, .7], 2: [.9, .7], 5: [.32, .82], 4: [.66, .82], 1: [.5, .94] },
    them: [[.42, .62], [.54, .66], [.3, .48], [.5, .5], [.7, .52], [.2, .6], [.82, .6], [.35, .3], [.62, .3], [.5, .4], [.5, .05]],
    ball: [.44, .7], win: true,
    arrows: [[.44, .7, .58, .48, "pass"], [.44, .7, .34, .8, "pass"], [.14, .44, .14, .32, "run"], [.86, .44, .86, .32, "run"]],
    note: "Forward if it is on; otherwise keep it and secure our shape.",
  },
  loseHigh: {
    zone: [0, 0.33], label: "Ball lost in the attacking third",
    us: { 7: [.78, .2], 10: [.6, .26], 2: [.9, .3], 9: [.5, .14], 8: [.44, .34], 11: [.2, .22], 6: [.56, .44], 3: [.14, .48], 5: [.36, .6], 4: [.64, .6], 1: [.5, .86] },
    them: [[.74, .14], [.62, .1], [.42, .08], [.24, .12], [.84, .24], [.5, .2], [.34, .3], [.66, .36], [.24, .44], [.5, .52], [.5, .02]],
    ball: [.74, .14],
    arrows: [[.78, .2, .75, .16, "press"], [.6, .26, .7, .16, "press"], [.9, .3, .84, .26, "press"], [.5, .14, .58, .11, "press"], [0.241, 0.214, 0.323, 0.202, "run"], [0.472, 0.319, 0.536, 0.276, "run"], [0.578, 0.410, 0.614, 0.351, "run"], [0.174, 0.461, 0.242, 0.422, "run"], [0.383, 0.572, 0.428, 0.517, "run"], [0.647, 0.567, 0.661, 0.502, "run"]],
    note: "Nearest players counter-press the ball; the whole team steps toward it to close the space and win the second ball.",
  },
  reorganize: {
    // Already regrouped: every player behind the ball, three compact lines with short distances between them.
    zone: [0.45, 0.76], zoneX: [0.22, 0.82], label: "Compact block behind the ball",
    us: { 9: [.46, .5], 10: [.6, .51], 11: [.32, .6], 8: [.46, .615], 6: [.6, .615], 7: [.74, .6], 3: [.3, .7], 5: [.44, .715], 4: [.58, .715], 2: [.72, .7], 1: [.5, .92] },
    them: [[.62, .42], [.5, .28], [.36, .34], [.76, .32], [.16, .44], [.88, .4], [.44, .4], [.9, .58], [.1, .62], [.5, .18], [.5, .04]],
    ball: [.62, .42],
    lines: [[9, 10], [11, 8, 6, 7], [3, 5, 4, 2]],
    arrows: [],
    note: "Everyone behind the ball: three compact lines, short distances between lines and between players, shifted to the ball side.",
  },
  loseLow: {
    // Players start spread out (as when we had the ball) and the arrows show where they must recover to.
    zone: [0.34, 1], label: "Ball lost in the middle or defensive third",
    us: { 9: [.5, .38], 10: [.52, .5], 11: [.08, .34], 7: [.94, .42], 8: [.3, .44], 6: [.72, .44], 3: [.06, .6], 5: [.4, .76], 4: [.6, .76], 2: [.94, .6], 1: [.5, .93] },
    them: [[.62, .44], [.5, .3], [.36, .34], [.74, .34], [.2, .4], [.84, .3], [.44, .5], [.7, .64], [.3, .62], [.5, .2], [.5, .04]],
    ball: [.62, .44],
    arrows: [[.08, .34, .24, .52, "run"], [.94, .42, .76, .52, "run"], [.3, .44, .42, .6, "run"], [.72, .44, .58, .62, "run"], [.06, .6, .2, .74, "run"], [.94, .6, .8, .74, "run"]],
    note: "Regroup behind the ball and protect the central space.",
  },
};
// Coaching decisions: the situation before the decision (no arrows), then the club's answer.
{
  const S = window.SCENES, bare = (k, label) => Object.assign({}, S[k], { arrows: [], shapes: [], lines: [], label: label || S[k].label });
  S.decLoseHigh = bare("loseHigh"); S.decLoseLow = bare("loseLow"); S.decWinHigh = bare("winHigh");
  // Ball won in our half: opponents block the lanes forward, the answer is to keep it with a safe pass and switch.
  S.decRetain = {
    zone: [0.5, 1], label: "Ball won in our half under pressure",
    us: { 6: [.44, .7], 8: [.3, .55], 10: [.58, .5], 9: [.5, .3], 11: [.12, .46], 7: [.88, .46], 3: [.1, .72], 2: [.9, .72], 5: [.3, .84], 4: [.66, .84], 1: [.5, .95] },
    them: [[.4, .64], [.5, .63], [.48, .76], [.34, .5], [.56, .44], [.66, .56], [.2, .52], [.8, .56], [.46, .24], [.6, .32], [.5, .04]],
    ball: [.44, .7], win: true,
    arrows: [[.44, .7, .33, .82, "pass"], [.3, .84, .63, .84, "pass"], [.66, .84, .88, .72, "pass"], [.88, .46, .88, .36, "run"]],
  };
  S.decRetain0 = bare("decRetain");
}
// Which diagram goes with each phase action, each principle step and each transition.
window.SCENE_FOR = {
  "Build play": "build", "Progress play": "progress", "Create opportunities": "create", "Finish": "finish",
  "Regroup": "loseLow", "Reorganize behind the ball": "reorganize", "Counter-press": "loseHigh",
  "Press the opponent": "press", "Limit space": "limit", "Concede space / compact": "concede", "Deny opportunities": "deny",
  "Counterattack / play forward": "winHigh", "Retain possession or hold shape": "winLow",
  "Press when the opposition builds out": "press", "Concede space / compact ": "concede",
  "Win it in the attacking third": "winHigh", "Win it in the middle or defensive third": "winLow",
  "Lose it in the attacking third": "loseHigh", "Lose it in the middle or defensive third": "loseLow",
};

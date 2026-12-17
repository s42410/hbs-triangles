/* Every picture in the lesson. Positions in metres (pitch 60 x 40, we attack to the right).
   The "right answer" is never typed by hand: it comes from TRI.judge, so a picture and its answer always agree. */
(function (root) {
  const S = {
    // the idea, step by step
    alone:   { car: [24, 20], mates: [], opp: [[28, 20]] },
    hidden:  { car: [24, 20], mates: [{ n: 8, p: [33, 20] }], opp: [[28, 20]] },
    out:     { car: [24, 20], mates: [{ n: 8, p: [30, 11] }], opp: [[28, 20]] },
    line:    { car: [24, 20], mates: [{ n: 8, p: [29, 15] }, { n: 6, p: [34, 10] }], opp: [[28, 20]] },
    good:    { car: [24, 20], mates: [{ n: 8, p: [30, 11] }, { n: 6, p: [26, 28] }], opp: [[28, 20]] },
    // scanning: the ball is on its way to 6; he looks over his shoulder before it arrives
    scan0:   { cn: 4, car: [16, 21], mates: [{ n: 6, p: [24, 20] }, { n: 8, p: [31, 13] }, { n: 7, p: [33, 29] }], opp: [[28, 21.5], [22, 26]] },
    scan2:   { cn: 6, car: [24, 20], mates: [{ n: 4, p: [16, 21] }, { n: 8, p: [31, 13] }, { n: 7, p: [33, 29] }], opp: [[28, 21.5], [22, 26]] },
    // questions
    q_flat:   { car: [30, 20], mates: [{ n: 3, p: [30, 10] }, { n: 5, p: [30, 30] }], opp: [[34, 16], [36, 25]] },
    q_shadow: { car: [22, 26], mates: [{ n: 6, p: [32, 26] }, { n: 7, p: [26, 34] }], opp: [[27, 26], [30, 31]] },
    q_good:   { car: [26, 30], mates: [{ n: 7, p: [33, 35] }, { n: 6, p: [22, 21] }], opp: [[31, 27], [24, 34]] },
    q_close:  { car: [34, 14], mates: [{ n: 9, p: [36, 11] }, { n: 8, p: [36, 17] }], opp: [[38, 14]] },
    q_who:    { car: [20, 12], mates: [{ n: 2, p: [24, 22] }, { n: 6, p: [29, 12] }], opp: [[25, 12], [27, 19]] },
    q_far:    { car: [14, 20], mates: [{ n: 6, p: [32, 8] }, { n: 3, p: [10, 29] }], opp: [[18, 17]] },
    q_good2:  { car: [40, 8], mates: [{ n: 11, p: [48, 5] }, { n: 8, p: [35, 16] }], opp: [[44, 10], [41, 14]] },
    // "where should 8 go?" spots
    // "tap where he should stand" (phones): the right area comes from the rules
    q_tap1:   { car: [24, 20], mates: [{ n: 6, p: [22, 30] }], opp: [[28, 20], [28, 28]], mover: 8 },
    q_tap2:   { car: [36, 26], mates: [{ n: 9, p: [44, 20] }], opp: [[41, 28], [39, 33], [48, 25]], mover: 6 },
    // "drag your teammates on the phone until there is a triangle"
    q_drag1:  { car: [26, 20], mates: [{ n: 8, p: [34, 20] }, { n: 6, p: [34, 27] }], opp: [[30, 20], [30, 24]], drag: [8, 6] },
    q_drag2:  { car: [36, 14], mates: [{ n: 9, p: [40, 14] }, { n: 11, p: [45, 14] }], opp: [[42, 18], [39, 9]], drag: [9, 11] },
    // the 4 rules, each as "problem → fix" (same players, so they move between the two pictures)
    r1a: { car: [24, 20], mates: [{ n: 8, p: [30, 16] }, { n: 6, p: [36, 12] }], opp: [[28, 21]] },
    r1b: { car: [24, 20], mates: [{ n: 8, p: [30, 16] }, { n: 6, p: [23, 28] }], opp: [[28, 21]] },
    r2a: { car: [24, 20], mates: [{ n: 8, p: [25, 11] }, { n: 6, p: [23, 28] }], opp: [[28, 20]] },
    r2b: { car: [24, 20], mates: [{ n: 8, p: [30, 11] }, { n: 6, p: [23, 28] }], opp: [[28, 20]] },
    r3a: { car: [24, 20], mates: [{ n: 8, p: [33, 20] }, { n: 6, p: [23, 28] }], opp: [[28, 20]] },
    r3b: { car: [24, 20], mates: [{ n: 8, p: [30, 11] }, { n: 6, p: [23, 28] }], opp: [[28, 20]] },
    r4a: { car: [24, 20], mates: [{ n: 8, p: [26, 17] }, { n: 6, p: [23, 28] }], opp: [[28, 20]] },
    r4b: { car: [24, 20], mates: [{ n: 8, p: [30, 11] }, { n: 6, p: [23, 28] }], opp: [[28, 20]] },
    // the lab: the coach drags players on the projector, the rules light up live
    lab: { car: [24, 20], mates: [{ n: 8, p: [33, 20] }, { n: 6, p: [31, 26] }], opp: [[28, 20], [29, 25]] },
    // "tap the player": who is hiding behind an opponent?
    q_pick1: { car: [22, 20], mates: [{ n: 8, p: [32, 20] }, { n: 6, p: [24, 29] }, { n: 9, p: [31, 11] }], opp: [[27, 20], [30, 17]], pick: 'm8' },
    // v17 · adult level: the diamond (a 3rd option) and the third man
    a_dia1: { cn: 6, car: [24, 20], mates: [{ n: 8, p: [30, 12] }, { n: 4, p: [19, 27] }, { n: 10, p: [33, 20] }], opp: [[28, 20]] },
    a_dia2: { cn: 6, car: [24, 20], mates: [{ n: 8, p: [30, 12] }, { n: 4, p: [19, 27] }, { n: 10, p: [34, 27] }], opp: [[28, 20]] },
    tm1: { cn: 6, car: [22, 20], mates: [{ n: 9, p: [31, 23] }, { n: 8, p: [27, 12] }], opp: [[33, 24], [25.5, 16.5]] },
    tm2: { cn: 9, car: [31, 23], mates: [{ n: 8, p: [34, 15] }, { n: 6, p: [22, 20] }], opp: [[33, 24], [25.5, 16.5]], runs: [[[27, 12], [34, 15]]] },
    tm3: { cn: 8, car: [34, 15], mates: [{ n: 9, p: [38, 24] }, { n: 11, p: [42, 9] }], opp: [[33, 24], [30, 14]] },
    // movement without the ball: wall pass (1-2), overlap, third man. cn = number of the player on the ball
    w1: { cn: 8, car: [24, 20], mates: [{ n: 6, p: [30, 27] }], opp: [[28, 20]] },
    w2: { cn: 6, car: [30, 27], mates: [{ n: 8, p: [35, 16] }], opp: [[28, 21]], runs: [[[24, 20], [35, 16]]] },
    w3: { cn: 8, car: [35, 16], mates: [{ n: 6, p: [32, 26] }], opp: [[28, 21]] },
    v1: { cn: 7, car: [38, 32], mates: [{ n: 3, p: [31, 34] }, { n: 9, p: [45, 23] }], opp: [[42, 32], [46, 24]] },
    v2: { cn: 7, car: [38, 32], mates: [{ n: 3, p: [44, 38.5] }, { n: 9, p: [45, 23] }], opp: [[42, 32], [46, 24]], runs: [[[31, 34], [44, 38.5]]] },
    v3: { cn: 3, car: [46, 38], mates: [{ n: 7, p: [41, 31] }, { n: 9, p: [50, 27] }], opp: [[41, 36], [53, 27]], runs: [[[38, 32], [41, 31]]] },
    t1: { cn: 5, car: [13, 20], mates: [{ n: 6, p: [22, 20] }, { n: 11, p: [28, 8] }], opp: [[24, 21], [19, 13]] },
    t2: { cn: 6, car: [22, 20], mates: [{ n: 11, p: [31, 13] }, { n: 5, p: [15, 22] }], opp: [[23.5, 21.5], [21, 12]], runs: [[[28, 8], [31, 13]]] },
    t3: { cn: 11, car: [33, 14], mates: [{ n: 6, p: [26, 22] }, { n: 9, p: [41, 19] }], opp: [[23.5, 21.5], [23, 12], [38, 12]] },
    // "you passed – where do you go now?" (8 just passed to 11)
    q_move: { cn: 11, car: [34, 11], mates: [{ n: 6, p: [30, 22] }], opp: [[30, 13], [39, 8]], spots: { 'א': [27, 15], 'ב': [35, 13.5], 'ג': [41, 16], 'ד': [21, 30] }, mover: 8 },
    // too many touches: the same start, played with 5 touches (lanes close, ball lost) and with 2 touches (pass + new triangle)
    k0: { cn: 6, car: [26, 20], mates: [{ n: 8, p: [33, 13] }, { n: 4, p: [21, 28] }], opp: [[32, 21], [37, 16], [27, 11], [16, 33]] },
    k1: { cn: 6, car: [27.2, 20.3], mates: [{ n: 8, p: [33, 13] }, { n: 4, p: [21, 28] }], opp: [[30.6, 20.6], [36, 15.5], [28.5, 12.6], [17.5, 31]] },
    k2: { cn: 6, car: [28.2, 20.8], mates: [{ n: 8, p: [33, 13] }, { n: 4, p: [21, 28] }], opp: [[30, 21.2], [35, 15], [30.2, 15.4], [19.5, 28.6]] },
    k3: { cn: 6, car: [28.8, 21.6], mates: [{ n: 8, p: [33, 13] }, { n: 4, p: [21, 28] }], opp: [[30.2, 22], [34, 15], [30.6, 17.2], [23.5, 25.8]] },
    k4: { cn: 6, car: [29.2, 22.4], mates: [{ n: 8, p: [33, 13] }, { n: 4, p: [21, 28] }], opp: [[30, 22.8], [33.5, 16], [30.4, 19.6], [26.6, 24.6]] },
    k5: { cn: 6, car: [30.4, 23.6], mates: [{ n: 8, p: [33, 13] }, { n: 4, p: [21, 28] }], opp: [[31.6, 23.8], [33.5, 16], [30.4, 20.2], [27.4, 24.4]] },
    g2: { cn: 8, car: [33, 13], mates: [{ n: 6, p: [27.2, 20.3] }, { n: 4, p: [21, 28] }], opp: [[30.6, 20.6], [36, 15.5], [28.5, 12.6], [17.5, 31]] },
    g3: { cn: 8, car: [34, 12.5], mates: [{ n: 6, p: [33, 22] }, { n: 11, p: [42, 9] }], opp: [[31, 19], [38, 15.5], [30.5, 13], [19, 30]], runs: [[[27.2, 20.3], [33, 22]]] },
    // pass or dribble? (knowledge_touches.md: an open mate → 1–2 touches; empty space / 1v1 on the wing near their box → keep it)
    d1: { cn: 4, car: [17, 21], mates: [{ n: 6, p: [15, 31] }, { n: 8, p: [24, 9] }], opp: [[15.8, 32.2], [25, 10.2], [42, 20], [44, 28]] },
    d2: { cn: 8, car: [30, 20], mates: [{ n: 11, p: [36, 10] }, { n: 6, p: [25, 28] }], opp: [[33, 18.6], [33.2, 22.4], [44, 16]] },
    d3: { cn: 7, car: [45, 6], mates: [{ n: 9, p: [52, 21] }, { n: 8, p: [36, 13] }], opp: [[48, 7.5], [52.8, 22.4], [36.5, 14.2]] },
    d4: { cn: 2, car: [9, 31], mates: [{ n: 4, p: [13, 21] }, { n: 6, p: [19, 30] }], opp: [[12, 30.5], [20, 24.5], [24, 33]] },
    pro0: { car: [12, 20], mates: [{ n: 6, p: [20, 13] }, { n: 8, p: [17, 28] }], opp: [[17, 20], [27, 16], [33, 27]] },
    q_where:  { car: [24, 20], mates: [{ n: 6, p: [20, 28] }], opp: [[28, 20], [31, 27]], spots: { 'א': [33, 20], 'ב': [18, 32], 'ג': [25, 23], 'ד': [31, 13] }, mover: 8 },
  };
  root.SCENES = S;
  if (typeof module !== 'undefined') module.exports = S;
})(typeof window !== 'undefined' ? window : globalThis);

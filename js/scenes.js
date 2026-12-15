/* Every picture in the lesson. Positions in metres (pitch 60 x 40, we attack to the right).
   The "right answer" is never typed by hand: it comes from TRI.judge, so a picture and its answer always agree. */
(function (root) {
  const S = {
    // the idea, step by step
    alone:   { car: [24, 20], mates: [], opp: [[28, 20]] },
    hidden:  { car: [24, 20], mates: [{ n: 8, p: [33, 20] }], opp: [[28, 20]] },
    out:     { car: [24, 20], mates: [{ n: 8, p: [32, 13] }], opp: [[28, 20]] },
    line:    { car: [24, 20], mates: [{ n: 8, p: [29, 15] }, { n: 6, p: [34, 10] }], opp: [[28, 20]] },
    good:    { car: [24, 20], mates: [{ n: 8, p: [31, 13] }, { n: 6, p: [26, 28] }], opp: [[28, 20]] },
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
    q_tap2:   { car: [36, 26], mates: [{ n: 9, p: [44, 20] }], opp: [[41, 25], [39, 32], [47, 24]], mover: 6 },
    // "drag your teammates on the phone until there is a triangle"
    q_drag1:  { car: [26, 20], mates: [{ n: 8, p: [34, 20] }, { n: 6, p: [34, 27] }], opp: [[30, 20], [30, 24]], drag: [8, 6] },
    q_drag2:  { car: [36, 14], mates: [{ n: 9, p: [40, 14] }, { n: 11, p: [45, 14] }], opp: [[42, 18], [39, 9]], drag: [9, 11] },
    // the 4 rules, each as "problem → fix" (same players, so they move between the two pictures)
    r1a: { car: [24, 20], mates: [{ n: 8, p: [31, 15] }, { n: 6, p: [17, 25] }], opp: [[28, 23]] },
    r1b: { car: [24, 20], mates: [{ n: 8, p: [31, 15] }, { n: 6, p: [22, 28] }], opp: [[28, 23]] },
    r2a: { car: [24, 20], mates: [{ n: 8, p: [31, 14] }, { n: 6, p: [31, 26] }], opp: [[28, 20]] },
    r2b: { car: [24, 20], mates: [{ n: 8, p: [31, 14] }, { n: 6, p: [23, 28] }], opp: [[28, 20]] },
    r3a: { car: [24, 20], mates: [{ n: 8, p: [33, 20] }, { n: 6, p: [23, 28] }], opp: [[28, 20]] },
    r3b: { car: [24, 20], mates: [{ n: 8, p: [32, 13] }, { n: 6, p: [23, 28] }], opp: [[28, 20]] },
    r4a: { car: [24, 20], mates: [{ n: 8, p: [26, 17] }, { n: 6, p: [23, 28] }], opp: [[28, 20]] },
    r4b: { car: [24, 20], mates: [{ n: 8, p: [31, 13] }, { n: 6, p: [23, 28] }], opp: [[28, 20]] },
    // the lab: the coach drags players on the projector, the rules light up live
    lab: { car: [24, 20], mates: [{ n: 8, p: [33, 20] }, { n: 6, p: [31, 26] }], opp: [[28, 20], [29, 25]] },
    // "tap the player": who is hiding behind an opponent?
    q_pick1: { car: [22, 20], mates: [{ n: 8, p: [32, 20] }, { n: 6, p: [24, 29] }, { n: 9, p: [31, 11] }], opp: [[27, 20], [30, 15]], pick: 'm8' },
    pro0: { car: [12, 20], mates: [{ n: 6, p: [20, 13] }, { n: 8, p: [17, 28] }], opp: [[17, 20], [27, 16], [33, 27]] },
    q_where:  { car: [24, 20], mates: [{ n: 6, p: [20, 28] }], opp: [[28, 20], [31, 27]], spots: { 'א': [33, 20], 'ב': [18, 32], 'ג': [25, 23], 'ד': [31, 13] }, mover: 8 },
  };
  root.SCENES = S;
  if (typeof module !== 'undefined') module.exports = S;
})(typeof window !== 'undefined' ? window : globalThis);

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
    q_where:  { car: [24, 20], mates: [{ n: 6, p: [20, 28] }], opp: [[28, 20], [31, 27]], spots: { 'א': [33, 20], 'ב': [18, 32], 'ג': [25, 23], 'ד': [31, 13] }, mover: 8 },
  };
  root.SCENES = S;
  if (typeof module !== 'undefined') module.exports = S;
})(typeof window !== 'undefined' ? window : globalThis);

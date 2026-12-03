export const version = Object.freeze({ engine:'1.0.0', graph:'1.0.0', mastery:'beta-power-1', events:1, memory:'FSRS-6/ts-fsrs-6.0.1', templates:1 });
export const model = Object.freeze({
  prior:2, confidenceScale:6, independentMinimum:4, masteryThreshold:.78, lowThreshold:.44, calibrationGate:.55,
  repeatedWeight:.27, maximumWeightedRepetitions:2, assistedWeight:.48, solutionWeight:.12, inferredWeight:.72,
  lookbackDays:30, maximumDiagnostic:10, decayDays:90,
  levels:[{p:0,n:0},{p:.59,n:3},{p:.66,n:5},{p:.72,n:7},{p:.77,n:9},{p:.81,n:12}],
  minutes:{ theory:25,diagnostic:6,reinforce:12,practice:15,review:8,assessment:12,challenge:18 },
  ranking:{review:5,observedGap:4,gap:3,uncertainty:2,prerequisite:2.5,preference:1.6,recency:1.5,objective:1},
});
export const dayMs=86400000;
export const safeId = value => typeof value==='string' && value.length>0 && value.length<=240 && !/[\u0000-\u001f\u007f]/u.test(value);
export const probability = n => Math.max(0,Math.min(1,n));

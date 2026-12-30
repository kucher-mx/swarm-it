export function grade(steps, observed) {
  if (steps.length !== observed.length) throw Error('Потрібне одне спостереження на кожен етап')
  return steps.map(([, expected], i) => {
    const actual = observed[i]
    if (!['pw','perf','both','none','unknown','repeat'].includes(actual)) {
      throw Error('Допустимі значення — pw, perf, both, none, repeat, unknown')
    }
    const status = actual === 'unknown' ? 'UNKNOWN' : actual === expected ? 'PASS' : 'FAIL'
    return { step: i+1, expected, actual, status }
  })
}

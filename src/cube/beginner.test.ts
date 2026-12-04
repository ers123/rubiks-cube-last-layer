import { expect, it } from 'vitest'
import { beginnerFormulas, beginnerStageCoverage, solveBeginner } from './beginner'
import { applySequence, createSolvedCube, FACE_DIR, isSolved, slotFromIndex } from './model'
import { formulas, gripQuestion, solvesGrip } from './gripQuiz'
import { areCornersOriented, areEdgesOriented, homesOf } from './solver'

it('covers every case at each stage and preserves the lower layers after each formula', () => {
  expect(beginnerStageCoverage()).toEqual([8, 27, 24, 12])
  for (const { seq } of beginnerFormulas) {
    const cube = createSolvedCube()
    applySequence(cube, seq)
    expect(cube.every((piece, index) => slotFromIndex(index).y === 1 || piece.every(({ color, dir }) =>
      dir.x === FACE_DIR[color].x && dir.y === FACE_DIR[color].y && dir.z === FACE_DIR[color].z,
    ))).toBe(true)
  }
})

it('solves a mixed last layer in stage order', () => {
  const cube = createSolvedCube()
  for (const { seq } of [...beginnerFormulas].reverse()) applySequence(cube, seq)
  const solution = solveBeginner(cube)
  expect(solution.failure).toBeUndefined()
  expect(solution.steps.map((step) => step.stage)).toEqual(solution.steps.map((step) => step.stage).sort())
  for (const [index, step] of solution.steps.entries()) {
    applySequence(cube, step.seq)
    if (step.stage === solution.steps[index + 1]?.stage) continue
    expect(areEdgesOriented(cube)).toBe(true)
    if (step.stage! >= 6) expect(areCornersOriented(cube)).toBe(true)
    if (step.stage! >= 7) expect(homesOf(cube).corners.every((home, i) => home === i)).toBe(true)
  }
  expect(isSolved(cube)).toBe(true)
})

it('uses the same formulas in the picture quiz', () => {
  for (const formula of formulas) {
    expect(solvesGrip(gripQuestion(formula), formula.front, formula.seq)).toBe(true)
  }
})

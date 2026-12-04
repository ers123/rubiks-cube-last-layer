import { CROSS_FORMULA } from './cross'
import { applySequence, cloneCube, createSolvedCube, isSolved, parseMoves, sequenceToString, slotFromIndex, type Cube, type Sticker } from './model'
import { isLastLayerSolved, validateLastLayer, type Solution, type SolveStep } from './solver'

export const beginnerFormulas = [
  { name: '윗면 십자', seq: CROSS_FORMULA, front: 'F' },
  { name: '윗면 색 맞추기', seq: "r U R' U' r' F R F'", front: 'L' },
  { name: '코너 자리 맞추기', seq: "R U2 R' U' R U2 r' F R' F' r", front: 'B' },
  { name: '엣지 자리 맞추기', seq: "R2 U S' U2 S U R2", front: 'R' },
  { name: '엣지 반대 방향', seq: "R2 U' S' U2 S U' R2", front: 'R' },
] as const

const setups = ['', 'U', 'U2', "U'"]
function inverse(seq: string) {
  return sequenceToString(parseMoves(seq).reverse().map(({ face, amount }) => ({
    face, amount: amount === 2 ? 2 : amount === 1 ? 3 : 1,
  })))
}

function stickers(cube: Cube): Sticker[] {
  return cube.flatMap((piece, index) => {
    const { x, y, z } = slotFromIndex(index)
    if (y !== 1 || (!x && !z)) return []
    return [...piece].sort((a, b) => b.dir.y - a.dir.y || a.dir.x - b.dir.x || a.dir.z - b.dir.z)
  })
}

const solved = createSolvedCube()
const home = stickers(solved)
const corners = home.map((sticker) => solved.some((piece) => piece.length === 3 && piece.includes(sticker)))
const goal = home.map(({ color }) => color).join('')
const projections = [
  (key: string) => [...key].filter((_, i) => !corners[i]).map((c) => c === 'U' ? '1' : '0').join(''),
  (key: string) => [...key].map((c) => c === 'U' ? '1' : '0').join(''),
  (key: string) => [...key].filter((_, i) => corners[i]).join(''),
  (key: string) => key,
]
type Action = { label: string; seq: string; kind: SolveStep['kind']; baseLabel: string }
const turns: Action[] = setups.slice(1).map((seq) => ({ seq, label: seq, baseLabel: seq, kind: 'setup' }))
const algorithms: Action[] = beginnerFormulas.map(({ name, seq }) => ({ seq, label: name, baseLabel: name, kind: 'alg' }))
const finishTurns = algorithms.slice(3).flatMap((action) => setups.map((setup) => ({ action, setup })))
const stages = [
  [...turns, algorithms[0]],
  [...turns, algorithms[1]],
  [...turns, algorithms[2]],
  finishTurns.map(({ action, setup }) => ({
    action, setup, seq: [setup, action.seq, inverse(setup)].filter(Boolean).join(' '),
  })),
] as const

type StagePath = Map<string, { move: number; next: string } | null>
const lookup: StagePath[] = []

export function beginnerStageCoverage(): number[] {
  return stages.map((moves, stage) => {
    if (lookup[stage]) return lookup[stage].size
    const project = projections[stage]
    const prior = projections[stage - 1]
    const target = project(goal)
    const reverse = moves.map(({ seq }) => {
      const cube = createSolvedCube()
      const initial = stickers(cube)
      applySequence(cube, inverse(seq))
      return stickers(cube).map((sticker) => initial.indexOf(sticker))
    })
    const paths: StagePath = new Map([[target, null]])
    const queue = [goal]
    for (const current of queue) {
      reverse.forEach((permutation, move) => {
        const previous = permutation.map((index) => current[index]).join('')
        if (prior && prior(previous) !== prior(goal)) return
        const key = project(previous)
        if (!paths.has(key)) {
          paths.set(key, { move, next: project(current) })
          queue.push(previous)
        }
      })
    }
    lookup[stage] = paths
    return paths.size
  })
}

export function solveBeginner(input: Cube): Solution {
  if (isLastLayerSolved(input)) return { alreadySolved: true, steps: [], caseName: '마지막 층 완성' }
  const problems = validateLastLayer(input)
  if (problems.length) return { alreadySolved: false, steps: [], caseName: '입력 확인 필요', failure: problems[0], problems }

  beginnerStageCoverage()
  const cube = cloneCube(input)
  const steps: SolveStep[] = []
  for (const [stage, moves] of stages.entries()) {
    const add = (action: Action) => {
      applySequence(cube, action.seq)
      steps.push({ ...action, stage: stage + 5, reps: 1, phase: stage < 2 ? 'oll' : 'pll', focus: [] })
    }
    const project = projections[stage]
    let key = project(stickers(cube).map(({ color }) => color).join(''))
    let next = lookup[stage].get(key)
    if (next === undefined) break
    while (next) {
      const move = moves[next.move]
      if ('action' in move) {
        const before = turns.find((turn) => turn.seq === move.setup)
        const after = turns.find((turn) => turn.seq === inverse(move.setup))
        if (before) add(before)
        add(move.action)
        if (after) add(after)
      } else add(move)
      key = next.next
      next = lookup[stage].get(key)
    }
  }
  if (!isSolved(cube)) return {
    alreadySolved: false, steps: [], caseName: '입력 확인 필요',
    failure: '아래 두 층과 사진에서 읽은 스티커 색을 다시 확인해 주세요.',
  }
  return { alreadySolved: false, steps, caseName: '블로그 초급 해법' }
}

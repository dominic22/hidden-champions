import { capacities, contradiction, measure, puzzles, statements, witnesses } from './puzzles.mjs'

export const puzzleDialog = document.querySelector('#puzzle')
const $ = selector => puzzleDialog.querySelector(selector)
const feedback = $('#feedback')
const { board, fountain } = puzzles
let current
const history = { board: [], fountain: [] }

for (const text of statements) {
  const line = document.createElement('li')
  line.textContent = text
  $('#statements').append(line)
}

for (const name of witnesses) {
  const card = document.createElement('button')
  card.innerHTML = `<img alt="" src="./art/${name.toLowerCase()}.webp"><span></span>${name}`
  card.onclick = () => {
    history.board.push(board.order)
    board.order = [...board.order, name]
    render()
  }
  $('#portraits').append(card)
}

for (const [index, size] of capacities.entries()) {
  const jug = document.createElement('div')
  jug.setAttribute('role', 'group')
  jug.setAttribute('aria-label', `${size} litre jug`)
  jug.innerHTML = `<div class="glass" style="--size:${size}"><strong></strong></div>
    <button data-action="fill">Fill</button>
    <button data-action="pour">Pour into ${capacities[1 - index]} L</button>
    <button data-action="empty">Empty</button>`
  for (const button of jug.querySelectorAll('button')) {
    button.onclick = () => {
      history.fountain.push(fountain.levels)
      fountain.levels = measure(fountain.levels, index, button.dataset.action)
      render()
    }
  }
  $('#jugs').append(jug)
}

function render() {
  const puzzle = puzzles[current]
  feedback.textContent = ''
  if (current === 'board') {
    const { order } = board
    for (const [index, card] of [...$('#portraits').children].entries()) {
      const position = order.indexOf(witnesses[index]) + 1
      card.disabled = position > 0
      card.querySelector('span').textContent = position || ''
    }
    $('#order').textContent = order.length ? order.join(' → ') : 'Who had it first?'
    if (order.length === witnesses.length && !board.solved) {
      feedback.textContent = `That doesn’t fit this note: “${contradiction(order)}”`
    }
  } else {
    for (const [index, jug] of [...$('#jugs').children].entries()) {
      const amount = fountain.levels[index]
      jug.style.setProperty('--level', `${amount / capacities[index] * 100}%`)
      jug.querySelector('strong').textContent = `${amount} / ${capacities[index]} L`
      for (const button of jug.querySelectorAll('button')) {
        const next = measure(fountain.levels, index, button.dataset.action)
        button.disabled = puzzle.solved || next[index] === amount
      }
    }
  }
  $('#undo').disabled = $('#reset').disabled = history[current].length === 0
  $('#actions').hidden = puzzle.solved
  $('#done').hidden = !puzzle.solved
  if (puzzle.solved) feedback.textContent = `★ ${puzzle.reward}`
}

$('#hint-button').onclick = () => { feedback.textContent = puzzles[current].hint }
$('#undo').onclick = () => {
  if (current === 'board') board.order = history.board.pop()
  else fountain.levels = history.fountain.pop()
  render()
}
$('#reset').onclick = () => {
  history[current] = []
  if (current === 'board') board.order = []
  else fountain.levels = [0, 0]
  render()
}
$('.exit').onclick = $('#done').onclick = () => puzzleDialog.close()

export function openPuzzle(id) {
  current = id
  $('#puzzle-title').textContent = puzzles[id].title
  $('#board').hidden = id !== 'board'
  $('#fountain').hidden = id !== 'fountain'
  render()
  puzzleDialog.showModal()
  puzzleDialog.scrollTop = 0
}

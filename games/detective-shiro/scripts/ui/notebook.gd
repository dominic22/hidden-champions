extends CanvasLayer
## Notebook — the one UI (design/ui/design.md §3–§4): a two-page kid's
## casebook. N spreads it open over a paused world; A/D turn pages; N or Esc
## closes and the town resumes exactly where it left off. The open book
## always renders BOTH leaves — `page` is only the turn state, a 0.12 s
## cosmetic content fade. Every drawn value re-reads GameState (+ the clock
## and Shiro's position) on the four GameState signals and on open (§4.4);
## the layer is PROCESS_MODE_ALWAYS so the spread animates over the held
## breath while the pausable world freezes beneath it.
##
## Input is polled with manual edge detection (the player.gd idiom) —
## deterministic under headless Input.action_press/release.

const GameStateScript := preload("res://scripts/game_state.gd")

# §4.1 geometry — grep-pinned verbatim.
const SPREAD_RECT := Rect2(96, 44, 1088, 632)
const PAGE_LEFT_RECT := Rect2(96, 44, 524, 632)
const PAGE_RIGHT_RECT := Rect2(660, 44, 524, 632)
const SPINE_GAP := 40
const CORNER_RADIUS := 18
const PAGE_MARGIN := 36
const DIM_ALPHA := 0.35
const ROW_TOP := 132
const ROW_GAP := 22
## The spread's center — the entrance scale pivots here.
const SPREAD_CENTER := Vector2(640, 360)
## The clock-zone clip (§4.2): case rows stop before the doodle furniture.
const ROW_CLIP_Y := 540.0
## §9: collapses bobs to 0 and tweens to 0.15 s crossfades.
const REDUCED_MOTION := false

@export var shiro_path: NodePath

## The turn state (0 = cases, 1 = map) — clamped, no wrap.
var page := 0

var _time := 0.0
var _entrance := 0.0
var _content_alpha := 1.0
var _data: Array = []
var _fade_tween: Tween
var _content_tween: Tween
var _drawer: BookDrawer
var _map
var _shiro: Node2D
var _prev_notebook := false
var _prev_cancel := false
var _prev_left := false
var _prev_right := false


func _ready() -> void:
	_drawer = BookDrawer.new()
	_drawer.name = "Spread"
	_drawer.book = self
	_drawer.process_mode = Node.PROCESS_MODE_ALWAYS
	_drawer.visible = false
	add_child(_drawer)
	_map = get_node_or_null("Map")
	if shiro_path != NodePath(""):
		_shiro = get_node_or_null(shiro_path)
	_data = _collect()
	GameState.case_opened.connect(_on_case_opened)
	GameState.clue_noted.connect(_on_clue_noted)
	GameState.case_solved.connect(_on_case_solved)
	GameState.fragment_gained.connect(_on_fragment_gained)


func _process(delta: float) -> void:
	_time += delta
	_poll_open_close()
	_poll_pages()
	var shown: bool = GameState.notebook_open or _entrance > 0.002
	_drawer.visible = shown
	_map.visible = shown
	if not shown:
		return
	var s := entrance_scale()
	var off := SPREAD_CENTER * (1.0 - s)
	_drawer.position = off
	_drawer.scale = Vector2(s, s)
	_map.position = off
	_map.scale = Vector2(s, s)
	_drawer.modulate.a = _entrance
	_map.modulate.a = _entrance
	_map.content_alpha = _content_alpha
	if _shiro != null:
		_map.player_world = _shiro.global_position
	_map.player_known = _shiro != null
	_drawer.queue_redraw()
	_map.queue_redraw()


## N toggles (blocked while a conversation is live — §3), Esc closes only.
func _poll_open_close() -> void:
	var nb := Input.is_action_pressed("notebook")
	if nb and not _prev_notebook:
		if GameState.notebook_open:
			_close()
		elif not DialogueRunner.is_active:
			_open()
	_prev_notebook = nb
	var cancel := Input.is_action_pressed("ui_cancel")
	if cancel and not _prev_cancel and GameState.notebook_open:
		_close()
	_prev_cancel = cancel


## Page edges while open: move_left → 0, move_right → 1 (clamp, no wrap).
func _poll_pages() -> void:
	if not GameState.notebook_open:
		_prev_left = Input.is_action_pressed("move_left")
		_prev_right = Input.is_action_pressed("move_right")
		return
	var left := Input.is_action_pressed("move_left")
	if left and not _prev_left:
		_set_page(0)
	_prev_left = left
	var right := Input.is_action_pressed("move_right")
	if right and not _prev_right:
		_set_page(1)
	_prev_right = right


## Open: flag + pause land the same frame (§3), then the 0.22 s entrance
## tween rides the ALWAYS layer over the frozen world. Reopening
## mid-close-fade resumes from the current entrance instead of snapping
## the book shut first.
func _open() -> void:
	GameState.notebook_open = true
	get_tree().paused = true
	_data = _collect()
	_content_alpha = 1.0
	_kill_content_tween()
	_fade_to(_entrance, 1.0, 0.15 if REDUCED_MOTION else 0.22)


## Close: unpause the same frame, then the paper fades out over the
## resumed town — the book leaving your hands.
func _close() -> void:
	GameState.notebook_open = false
	get_tree().paused = false
	_kill_content_tween()
	_fade_to(_entrance, 0.0, 0.15 if REDUCED_MOTION else 0.12)


func _set_page(p: int) -> void:
	p = clampi(p, 0, 1)
	if p == page:
		return
	page = p
	_kill_content_tween()
	_content_alpha = 0.0
	_content_tween = create_tween()
	_content_tween.tween_method(_set_content_alpha, 0.0, 1.0, 0.15 if REDUCED_MOTION else 0.12)


func _fade_to(from: float, to: float, dur: float) -> void:
	if _fade_tween != null:
		_fade_tween.kill()
	_entrance = from
	_fade_tween = create_tween()
	_fade_tween.tween_method(_set_entrance, from, to, dur).set_trans(Tween.TRANS_CUBIC).set_ease(
		Tween.EASE_OUT
	)


func _set_entrance(v: float) -> void:
	_entrance = v


func _set_content_alpha(v: float) -> void:
	_content_alpha = v


func _kill_content_tween() -> void:
	if _content_tween != null:
		_content_tween.kill()


func entrance_scale() -> float:
	if REDUCED_MOTION:
		return 1.0
	return lerpf(0.94, 1.0, _entrance)


## The test seam (§4.4): exactly what the render draws, built by the same
## _collect() the left page uses.
func snapshot() -> Dictionary:
	return {
		"open": GameState.notebook_open,
		"page": page,
		"placeholder": _data.is_empty(),
		"star_fragments": GameState.star_fragments,
		"cases": _data,
	}


## The render contract's data source: GameState only, no cached copies.
func _collect() -> Array:
	var rows: Array = []
	for record in GameState.cases().values():
		var clues: Array = []
		for clue in record.clues:
			clues.append({"text": clue.text, "timestamp": clue.timestamp})
		(
			rows
			. append(
				{
					"id": String(record.id),
					"title": record.title,
					"solved": record.state == GameStateScript.CaseState.SOLVED,
					"clues": clues,
				}
			)
		)
	return rows


func _on_case_opened(_id: StringName) -> void:
	_data = _collect()


func _on_clue_noted(_id: StringName, _text: String) -> void:
	_data = _collect()


func _on_case_solved(_id: StringName) -> void:
	_data = _collect()


func _on_fragment_gained(_total: int) -> void:
	_data = _collect()


## The spread: dim wash, drop shadow, spine shadow, both paper leaves,
## brass pins — then the left page's content.
func _draw_spread(ci: CanvasItem) -> void:
	var font := ThemeDB.fallback_font
	# Dim the frozen town (grown wide so the entrance scale still covers it).
	ci.draw_rect(Rect2(-100, -100, 1480, 920), Color(Palette.INK, DIM_ALPHA))
	# 3-step drop shadow under the spread (+4/+8/+12 px, ink α 0.06).
	for k in 3:
		var grow := float(k + 1) * 4.0
		Doodle.crisp_rounded_rect(
			ci,
			SPREAD_RECT.grow_individual(grow, grow, grow, grow),
			CORNER_RADIUS + grow,
			Color(Palette.INK, 0.06),
			Color(0, 0, 0, 0),
			0.0
		)
	# Soft ink shadow gradient inside the spine gap (mockup 0 → 0.10 → 0).
	for k in 8:
		var t := (float(k) + 0.5) / 8.0
		var a := 0.10 * (1.0 - absf(t * 2.0 - 1.0))
		ci.draw_rect(
			Rect2(620.0 + SPINE_GAP * k / 8.0, 44, SPINE_GAP / 8.0, 632), Color(Palette.INK, a)
		)
	# Both leaves, always (§4.4): cream left, a hair-deeper right.
	Doodle.paper(ci, PAGE_LEFT_RECT, CORNER_RADIUS, Palette.PARCHMENT)
	Doodle.paper(ci, PAGE_RIGHT_RECT, CORNER_RADIUS, Doodle.page_shade())
	Doodle.star(ci, 116, 62, 5.0, Palette.GOLD_STAR, Palette.SEPIA)
	Doodle.star(ci, 680, 62, 5.0, Palette.GOLD_STAR, Palette.SEPIA)
	_draw_left_page(ci, font)


## "My Cases" (§4.2): title, fragment badge, case rows with checked boxes,
## stamps and stars — or the pre-notice "???" placeholders — plus the taped
## clock doodle and paw prints.
func _draw_left_page(ci: CanvasItem, font: Font) -> void:
	var ca := _content_alpha
	ci.draw_string(
		font,
		Vector2(132, 96),
		"My Cases",
		HORIZONTAL_ALIGNMENT_LEFT,
		-1,
		28,
		Color(Palette.INK, ca)
	)
	Doodle.wavy_line(ci, Vector2(132, 106), Vector2(252, 106), Color(Palette.RED_ACCENT, ca), 3.0)
	var pulse := 1.0 if REDUCED_MOTION else 1.0 + 0.06 * sin(_time * TAU * 0.5)
	Doodle.star(ci, 524, 84, 11.0 * pulse, Color(Palette.GOLD_STAR, ca), Color(Palette.INK, ca))
	ci.draw_string(
		font,
		Vector2(542, 90),
		"x %d" % GameState.star_fragments,
		HORIZONTAL_ALIGNMENT_LEFT,
		-1,
		16,
		Color(Palette.INK, ca)
	)
	if _data.is_empty():
		for r in 2:
			var ry := float(ROW_TOP + r * 44)
			Doodle.crisp_rounded_rect(
				ci, Rect2(132, ry, 26, 26), 6.0, Palette.PARCHMENT, Palette.INK, 3.0
			)
			ci.draw_string(
				font,
				Vector2(172, ry + 20),
				"???",
				HORIZONTAL_ALIGNMENT_LEFT,
				-1,
				20,
				Color(Palette.SEPIA, 0.55 * ca)
			)
		ci.draw_string(
			font,
			Vector2(132, ROW_TOP + 92),
			"(something odd goes here - go notice something!)",
			HORIZONTAL_ALIGNMENT_LEFT,
			-1,
			13,
			Color(Palette.SEPIA, 0.75 * ca)
		)
	else:
		var row_y := float(ROW_TOP)
		for row: Dictionary in _data:
			if row_y > ROW_CLIP_Y:
				break
			_draw_case_row(ci, font, row, row_y, ca)
			row_y += _row_height(row) + ROW_GAP
	# The taped clock doodle: hands are a pure function of GameClock.minutes,
	# frozen while open because the clock is paused.
	Doodle.clock_face(ci, 524, 588, 28.0, GameClock.minutes)
	Doodle.tape(ci, Vector2(524, 552), 60, 16, -4.0, Palette.TAPE_BLUE, true)
	var stamp := GameClock.hhmm
	var stamp_w := font.get_string_size(stamp, HORIZONTAL_ALIGNMENT_LEFT, -1, 12).x
	ci.draw_string(
		font,
		Vector2(524 - stamp_w / 2.0, 634),
		stamp,
		HORIZONTAL_ALIGNMENT_LEFT,
		-1,
		12,
		Color(Palette.SEPIA, ca)
	)
	for k in 4:
		var lateral := 3.0 if k % 2 == 1 else -3.0
		Doodle.paw(
			ci,
			Vector2(152 + k * 29.5 + lateral, 630 - k * 20.6),
			-35.0,
			Color(Palette.SEPIA, 0.22 * ca)
		)


## One case row (§4.2): checkbox, title, clue lines with timestamps; the
## SOLVED state adds the red check, gold star and red underline.
func _draw_case_row(ci: CanvasItem, font: Font, row: Dictionary, row_y: float, ca: float) -> void:
	var title := str(row["title"])
	var solved: bool = row["solved"]
	Doodle.crisp_rounded_rect(
		ci, Rect2(132, row_y, 26, 26), 6.0, Palette.PARCHMENT, Palette.INK, 3.0
	)
	ci.draw_string(
		font,
		Vector2(172, row_y + 20),
		title,
		HORIZONTAL_ALIGNMENT_LEFT,
		-1,
		20,
		Color(Palette.INK, ca)
	)
	if solved:
		Doodle.check(ci, 132, row_y)
		Doodle.star(ci, 572, row_y + 12, 8.0, Color(Palette.GOLD_STAR, ca), Color(Palette.INK, ca))
		var title_w := font.get_string_size(title, HORIZONTAL_ALIGNMENT_LEFT, -1, 20).x
		Doodle.wavy_line(
			ci,
			Vector2(172, row_y + 27),
			Vector2(172 + title_w, row_y + 27),
			Color(Palette.RED_ACCENT, ca),
			2.5
		)
	var clues: Array = row["clues"]
	for k in clues.size():
		var clue: Dictionary = clues[k]
		var baseline := row_y + 46.0 + k * 24.0
		ci.draw_string(
			font,
			Vector2(196, baseline),
			str(clue["text"]),
			HORIZONTAL_ALIGNMENT_LEFT,
			-1,
			15,
			Color(Palette.INK, 0.9 * ca)
		)
		var stamp := str(clue["timestamp"])
		var stamp_w := font.get_string_size(stamp, HORIZONTAL_ALIGNMENT_LEFT, -1, 13).x
		ci.draw_string(
			font,
			Vector2(584 - stamp_w, baseline),
			stamp,
			HORIZONTAL_ALIGNMENT_LEFT,
			-1,
			13,
			Color(Palette.SEPIA, ca)
		)


func _row_height(row: Dictionary) -> float:
	var n: int = row["clues"].size()
	return maxf(26.0, 46.0 + (n - 1) * 24.0 + 8.0)


class BookDrawer:
	extends Node2D
	## The CanvasLayer cannot _draw — this is its pen. All geometry lives in
	## notebook.gd; the node only carries the draw call.
	var book

	func _draw() -> void:
		book._draw_spread(self)

extends CanvasLayer
## DialogueBox — the diegetic conversation strip (design/ui/design.md §6):
## a parchment strip taped to the bottom of the screen, the world alive and
## untinted behind it (layer 60 renders above the tint, no dim of its own).
## The box never reads input — the player's existing interact poll advances
## DialogueRunner; this renders its signals: line_changed fills the plate
## and text (with a 0.15 s entrance, the plate lagging 0.04 s), finished
## hides the strip the same frame, no exit animation.
##
## Headless note: _draw() does not run under the dummy driver, so the
## speaker/text state stays queryable (`plate_text`, `body_text`).

const REDUCED_MOTION := false

# §6.1 geometry — grep-pinned verbatim.
const DIALOGUE_RECT := Rect2(88, 580, 1104, 108)
const PLATE_RECT := Rect2(112, 556, 168, 48)
const TEXT_RECT := Rect2(120, 600, 980, 72)
const TEXT_BASELINE := 622.0
const TEXT_LINE_HEIGHT := 24.0
const TEXT_MAX_LINES := 3

## The speaker on the plate and the line's text — kept as state so the
## render and the suite read the same thing.
var plate_text := ""
var body_text := ""

var _time := 0.0
var _slide := 0.0
var _plate_slide := 0.0
var _tween: Tween
var _was_active := false
var _strip: StripDrawer
var _plate: PlateDrawer


func _ready() -> void:
	_strip = StripDrawer.new()
	_strip.name = "Strip"
	_strip.box = self
	_strip.process_mode = Node.PROCESS_MODE_ALWAYS
	_strip.visible = false
	add_child(_strip)
	_plate = PlateDrawer.new()
	_plate.name = "Plate"
	_plate.box = self
	_plate.process_mode = Node.PROCESS_MODE_ALWAYS
	_plate.visible = false
	add_child(_plate)
	DialogueRunner.line_changed.connect(_on_line_changed)
	DialogueRunner.finished.connect(_on_finished)


func _process(delta: float) -> void:
	_time += delta
	# Hidden whenever no conversation is live — finished also hides the same
	# frame; this is the idle-state guard (§6.2).
	visible = DialogueRunner.is_active
	if not visible:
		return
	_strip.queue_redraw()
	_plate.queue_redraw()


func _on_line_changed(_index: int) -> void:
	var line := DialogueRunner.current_line()
	plate_text = str(line.get("speaker", ""))
	body_text = str(line.get("text", ""))
	visible = true
	if not _was_active:
		_was_active = true
		_play_entrance()


func _on_finished() -> void:
	_was_active = false
	visible = false


## Entrance (§6.2): strip slides 12 px up + fades over 0.15 s TRANS_CUBIC,
## the plate lagging 0.04 s behind.
func _play_entrance() -> void:
	if _tween != null:
		.tween.kill()
	_slide = 0.0
	_plate_slide = 0.0
	var dur := 0.15
	_tween = create_tween()
	_tween.tween_method(_set_slide, 0.0, 1.0, dur).set_trans(Tween.TRANS_CUBIC).set_ease(
		Tween.EASE_OUT
	)
	_tween.parallel().tween_interval(0.04)
	_tween.tween_method(_set_plate_slide, 0.0, 1.0, dur).set_trans(Tween.TRANS_CUBIC).set_ease(
		Tween.EASE_OUT
	)


func _set_slide(v: float) -> void:
	_slide = v
	_strip.position.y = 12.0 * (1.0 - v) if not REDUCED_MOTION else 0.0
	_strip.modulate.a = v


func _set_plate_slide(v: float) -> void:
	_plate_slide = v
	_plate.position.y = 12.0 * (1.0 - v) if not REDUCED_MOTION else 0.0
	_plate.modulate.a = v


## The taped parchment strip: paper, tapes, wrapped text, E keycap + the
## bobbing advance chevron.
func _draw_strip(ci: CanvasItem) -> void:
	var font := ThemeDB.fallback_font
	Doodle.paper(ci, DIALOGUE_RECT, 14.0, Palette.PARCHMENT, 2.0)
	Doodle.tape(ci, Vector2(172, 580), 64, 18, -5.0, Palette.TAPE_YELLOW)
	Doodle.tape(ci, Vector2(1108, 580), 64, 18, 4.0, Palette.TAPE_BLUE)
	var lines := Doodle.wrapped_lines(font, body_text, TEXT_RECT.size.x, 17)
	for k in mini(lines.size(), TEXT_MAX_LINES):
		ci.draw_string(
			font,
			Vector2(TEXT_RECT.position.x, TEXT_BASELINE + k * TEXT_LINE_HEIGHT),
			lines[k],
			HORIZONTAL_ALIGNMENT_LEFT,
			-1,
			17,
			Palette.INK
		)
	Doodle.keycap(ci, 1108, 656, 24, "E")
	var bob := 0.0 if REDUCED_MOTION else sin(_time * TAU * 1.1) * 2.5
	var pulse := lerpf(0.65, 1.0, 0.5 + 0.5 * sin(_time * TAU * 1.1))
	Doodle.chevron(
		ci,
		Vector2(1152, 668 + bob),
		12.0,
		0.0,
		Color(Palette.RED_ACCENT, pulse),
		3.0
	)


## The speaker's name plate: PAGE_SHADE paper + the color-coded washi tape
## (yellow Shiro, rose Aoi, blue anyone else — the name text is the identity,
## the tape is bonus dual-coding, §6.2/§11).
func _draw_plate(ci: CanvasItem) -> void:
	var font := ThemeDB.fallback_font
	Doodle.paper(ci, PLATE_RECT, 10.0, Doodle.page_shade(), 1.5)
	var tape_color := Palette.TAPE_BLUE
	if plate_text == "Shiro":
		tape_color = Palette.TAPE_YELLOW
	elif plate_text == "Aoi":
		tape_color = Palette.TAPE_ROSE
	Doodle.tape(ci, Vector2(268, 554), 40, 12, 8.0, tape_color)
	var w := font.get_string_size(plate_text, HORIZONTAL_ALIGNMENT_LEFT, -1, 18).x
	ci.draw_string(
		font,
		Vector2(196 - w / 2.0, 586),
		plate_text,
		HORIZONTAL_ALIGNMENT_LEFT,
		-1,
		18,
		Palette.INK
	)


class StripDrawer extends Node2D:
	## The CanvasLayer cannot _draw — this is its pen for the strip.
	var box

	func _draw() -> void:
		box._draw_strip(self)


class PlateDrawer extends Node2D:
	## …and its pen for the name plate (separate so the lag tween rides the
	## node transform + modulate).
	var box

	func _draw() -> void:
		box._draw_plate(self)

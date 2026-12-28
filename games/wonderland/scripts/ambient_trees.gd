extends Node2D
## Ambient forest treeline (visuals/01-gameplay.png): a gnarled tree roughly
## every 450px, rooted at the ground line behind the gameplay — kinked
## trunks, layered canopy blobs in a sage size cascade with golden
## highlights, and a slow canopy sway. The treeline breaks the painted
## horizon. Every detail is phase-locked to the tree's world position —
## no randomness, stable in headless runs.

const PAINTED := preload("res://scripts/painted_prop.gd")
const PAINT_PATH := "res://assets/props/tree.png"
const PAINTED_HEIGHT := 190.0

@export var start_x := -100.0
@export var end_x := 6000.0
@export var tree_spacing := 450.0

var _time := 0.0
var _painted: Texture2D
var _paint_checked := false


func _process(delta: float) -> void:
	_time += delta
	queue_redraw()


func _draw() -> void:
	var count := int((end_x - start_x) / tree_spacing)
	for i in range(count):
		var base_x := start_x + float(i) * tree_spacing + sin(i * 7.7) * 90.0
		var phase := base_x * 0.021
		var scale := 0.85 + _hash(phase * 1.3) * 0.45
		var sway := sin(_time * 0.6 + phase) * 2.0
		if _paint() != null:
			var draw_h := PAINTED_HEIGHT * scale
			var draw_w := draw_h * float(_painted.get_width()) / float(_painted.get_height())
			draw_texture_rect(
				_painted, Rect2(base_x - draw_w * 0.5 + sway, -draw_h, draw_w, draw_h), false
			)
			continue
		var trunk_h := 150.0 * scale

		# Gnarled trunk: two kinked boot-brown segments rooted with a foot,
		# a moss collar at the root, and a crooked branch stub.
		var foot := Vector2(base_x, 0.0)
		var kink := foot + Vector2(sin(i * 2.3) * 12.0, -trunk_h * 0.55)
		var crown := kink + Vector2(sin(i * 4.7) * 9.0 + sway, -trunk_h * 0.45)
		draw_line(foot, kink, Palette.BOOT_BROWN, 9.0 * scale)
		draw_line(kink, crown, Palette.BOOT_BROWN, 6.5 * scale)
		draw_circle(foot, 6.0 * scale, Palette.BOOT_BROWN)
		draw_circle(foot + Vector2(-3.0, -2.0), 3.0, Palette.SAGE_GREEN)
		var stub_side := 1.0 if sin(i * 9.1) >= 0.0 else -1.0
		var stub := kink + Vector2(stub_side * 15.0 * scale, -5.0 * scale)
		draw_line(kink, stub, Palette.BOOT_BROWN, 4.0 * scale)
		draw_circle(stub, 4.5 * scale, Palette.SAGE_GREEN)

		# Layered canopy: three blob tiers in a size cascade — a deep base,
		# a sage middle, a lit crown (the reference's sunlit tops).
		for tier in range(3):
			var spread := (46.0 - float(tier) * 10.0) * scale
			var tier_y := crown.y - float(tier) * 12.0 * scale
			var col := Palette.SAGE_DEEP
			if tier == 1:
				col = Palette.SAGE_GREEN
			elif tier == 2:
				col = Palette.TUFT_YELLOW
			for blob in range(3):
				var blob_x := (
					crown.x
					+ (float(blob) - 1.0) * spread * 0.62
					+ sin(phase + blob * 2.7 + tier * 1.3) * 5.0
				)
				var blob_r := spread * (0.72 + _hash(phase + blob * 3.1 + tier * 7.7) * 0.34)
				draw_circle(Vector2(blob_x, tier_y + sin(phase * 1.7 + blob) * 3.0), blob_r, col)

		# Golden highlight dots on the canopy's sun side.
		for glint in range(3):
			var glint_x := crown.x - 18.0 * scale + float(glint) * 9.0 * scale
			var glint_y := crown.y - 26.0 * scale + sin(phase * 2.9 + glint) * 8.0 * scale
			var glint_col := Palette.BERET_YELLOW if glint == 1 else Palette.TUFT_YELLOW
			draw_circle(Vector2(glint_x, glint_y), 2.2, glint_col)


func _paint() -> Texture2D:
	if not _paint_checked:
		_paint_checked = true
		_painted = PAINTED.load_texture(PAINT_PATH)
	return _painted


func _hash(value: float) -> float:
	# Deterministic 0..1 from a position-locked phase — no randomness.
	return absf(fmod(sin(value * 12.9898) * 43758.5453, 1.0))

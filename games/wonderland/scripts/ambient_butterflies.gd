extends Node2D
## Drifting butterflies and the Hollow's fireflies (visuals/01-gameplay.png,
## visuals/09-night-lofi.png): butterflies flutter on phase-locked sine
## paths across the level band, wings beating; around the Lantern Hollow a
## band of fireflies pulses its warm glow — the night-lofi reference's
## bioluminescence. All motion is a pure function of the accumulated run
## time — no randomness, no clocks.

const PAINTED := preload("res://scripts/painted_prop.gd")
const PAINT_PATH := "res://assets/props/butterfly.png"

@export var butterfly_count := 6
@export var band_center := 2950.0
@export var band_half_width := 3050.0
@export var flight_top := 300.0
@export var flight_height := 150.0
@export var firefly_count := 10

@export var firefly_band_center := 5300.0
@export var firefly_band_half_width := 300.0

var _time := 0.0
var _painted: Texture2D
var _paint_checked := false


func _process(delta: float) -> void:
	_time += delta
	queue_redraw()


func _draw() -> void:
	for i in range(butterfly_count):
		var home_x := band_center + sin(i * 91.3) * band_half_width
		var x := home_x + sin(_time * (0.35 + _hash(i * 1.7) * 0.25) + i * 1.9) * 46.0
		var y := (
			flight_top
			+ _hash(i * 4.3) * flight_height
			+ sin(_time * (0.9 + _hash(i * 2.6) * 0.5) + i * 2.3) * 26.0
		)
		var flap := absf(sin(_time * 11.0 + i * 3.7))
		if _paint() != null:
			draw_set_transform(Vector2(x, y), 0.0, Vector2(0.55 + flap * 0.45, 1.0))
			PAINTED.draw_centered(self, _painted)
			draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)
			continue
		var col := Palette.TUNIC_CREAM
		if i % 3 == 1:
			col = Palette.BLUSH_PINK
		elif i % 3 == 2:
			col = Palette.BERET_YELLOW
		# Two wing blobs around an ink body line — the flap squeezes the
		# wings toward the body.
		var wing := 3.4 * (0.55 + flap * 0.45)
		draw_circle(Vector2(x - wing, y - 1.0), wing, Color(col, 0.9))
		draw_circle(Vector2(x + wing, y - 1.0), wing, Color(col, 0.9))
		draw_line(Vector2(x, y - 3.0), Vector2(x, y + 2.0), Palette.INK_DARK, 1.2)

	# The Hollow's fireflies: warm glow dots on slow sine paths, each
	# pulsing on its own phase — the bioluminescent night-lofi band.
	for f in range(firefly_count):
		var fx := (
			firefly_band_center
			+ sin(f * 7.3) * firefly_band_half_width * 0.9
			+ sin(_time * 0.5 + f * 1.9) * 30.0
		)
		var fy := 300.0 + _hash(f * 3.9) * 170.0 + sin(_time * 0.8 + f * 1.1) * 22.0
		var pulse := 0.5 + 0.5 * sin(_time * 2.2 + f * 2.7)
		draw_circle(Vector2(fx, fy), 5.5, Color(Palette.EMBER_ORANGE, 0.10 + pulse * 0.12))
		draw_circle(Vector2(fx, fy), 2.2, Color(Palette.FLAME_GOLD, 0.25 + pulse * 0.35))
		draw_circle(Vector2(fx, fy), 1.0, Color(Palette.FLAME_GOLD, 0.4 + pulse * 0.4))


func _paint() -> Texture2D:
	if not _paint_checked:
		_paint_checked = true
		_painted = PAINTED.load_texture(PAINT_PATH)
	return _painted


func _hash(value: float) -> float:
	# Deterministic 0..1 from a position-locked phase — no randomness.
	return absf(fmod(sin(value * 12.9898) * 43758.5453, 1.0))

extends Node2D
## Painterly parallax hills (visuals/pass-1-storybook/05-world.png's rolling,
## haze-tinted silhouettes): soft sine-sum profiles whose wavelengths all
## divide the band evenly, so the profile wraps seamlessly under
## motion_mirroring. Depth comes from stacked translucent washes that grow
## deeper toward the base — no hard edges, no flat single-color polygons.
## Deterministic: phases are constants, never per-frame randomness.

const WASH_COUNT := 4
const WASH_ALPHA := 0.18
const RIDGE_STEP := 12.0
const PAINTED := preload("res://scripts/painted_prop.gd")
const FAR_PATH := "res://assets/backdrop/hills_far.png"
const NEAR_PATH := "res://assets/backdrop/hills_near.png"
const SKIRT := 900.0

@export var band_width := 2000.0
@export var horizon_y := 140.0
@export var amplitude := 60.0
@export var hill_color := Color(0.66, 0.75, 0.63)
@export var haze_color := Color(0.96, 0.89, 0.82)

var _band: Texture2D
var _skirt := Color(0.36, 0.58, 0.30)
var _skirt_pending := true
var _paint_checked := false


func _draw() -> void:
	if _painted_band():
		return
	# The silhouette: a sum of sines, all with an integer number of cycles
	# across the band, so x=0 and x=band match exactly.
	var base_profile := func(x: float) -> float:
		var t := TAU * x / band_width
		return (
			sin(t * 2.0 + 0.7) * amplitude * 0.5
			+ sin(t * 5.0 + 2.9) * amplitude * 0.3
			+ sin(t * 9.0 + 5.1) * amplitude * 0.2
		)

	# A warm haze glow hugging the ridge — the soft gradient light of the
	# reference's low sun. Two stacked passes make it read as soft light,
	# not a line.
	var glow_points := PackedVector2Array()
	var steps := 80
	for i in range(steps + 1):
		var x := band_width * float(i) / float(steps)
		glow_points.append(Vector2(x, horizon_y + base_profile.call(x) - 4.0))
	draw_polyline(glow_points, Color(haze_color, 0.12), 18.0)
	draw_polyline(glow_points, Color(haze_color, 0.22), 7.0)

	# The hill body: opaque from the ridge profile down to the skirt, then
	# translucent depth washes whose surfaces sit progressively lower —
	# stacked on top they ramp the tone from ridge light to base deep,
	# soft all the way down (never a flat single-color polygon).
	var body := PackedVector2Array()
	for i in range(steps + 1):
		var x := band_width * float(i) / float(steps)
		body.append(Vector2(x, horizon_y + base_profile.call(x)))
	body.append(Vector2(band_width, 600.0))
	body.append(Vector2(0.0, 600.0))
	draw_colored_polygon(body, hill_color)
	for k in range(1, WASH_COUNT + 1):
		var drop := RIDGE_STEP * float(k)
		var wash := PackedVector2Array()
		for i in range(steps + 1):
			var x := band_width * float(i) / float(steps)
			wash.append(Vector2(x, horizon_y + base_profile.call(x) + drop))
		wash.append(Vector2(band_width, 600.0))
		wash.append(Vector2(0.0, 600.0))
		var deep := hill_color.lerp(Palette.FERN_DEEP, 0.55)
		draw_colored_polygon(wash, Color(deep, WASH_ALPHA))

	# Tree-line speckle along the ridge: tiny rounded crowns, position-locked
	# by phase — the storybook texture of distant woods. Spacing divides the
	# band exactly, so the speckle wraps seamlessly under mirroring.
	var trees := maxi(2, roundi(band_width / 26.0))
	var spacing := band_width / float(trees)
	for i in range(trees):
		var x := float(i) * spacing
		var y: float = horizon_y + base_profile.call(x)
		var r := 2.0 + absf(fmod(sin(i * 12.9898) * 43758.5453, 1.0)) * 2.5
		draw_circle(Vector2(x, y + 1.0), r, Color(hill_color, 0.55))


func _painted_band() -> bool:
	if not _paint_checked:
		_paint_checked = true
		var path := NEAR_PATH if int(band_width) == 2200 else FAR_PATH
		_band = PAINTED.load_texture(path)
	if _band == null or _band.get_width() != int(band_width):
		return false
	if _skirt_pending:
		_skirt = _bottom_color(_band)
		_skirt_pending = false
	# Ridge baseline is painted on the contract row, which matches horizon_y.
	draw_texture(_band, Vector2.ZERO)
	# The painted canvas ends in a straight cut. Continue the bottom color
	# downward so that screen-edge never lands inside the view.
	draw_rect(Rect2(0.0, float(_band.get_height()), float(_band.get_width()), SKIRT), _skirt)
	return true


func _bottom_color(band: Texture2D) -> Color:
	var img := band.get_image()
	if img == null:
		return _skirt
	if img.is_compressed():
		img.decompress()
	var y := img.get_height() - 1
	var sum := Color(0.0, 0.0, 0.0, 0.0)
	for x in range(img.get_width()):
		sum += img.get_pixel(x, y)
	return sum / float(img.get_width())

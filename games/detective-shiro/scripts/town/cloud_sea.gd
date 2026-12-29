extends ParallaxBackground
## The cloud sea under the floating island (design/map/design.md §7): two
## parallax depth banks of code-drawn cumuli — a near bank of big cream
## clouds with cool undersides over a lighter, translucent far bank —
## drifting east and bobbing on a slow sine. Blob positions, radii and lobe
## offsets stay pure index-hash functions (the determinism house rule); the
## motion is time-based, so fixed-fps headless runs stay frame-identical.
## This is the only animation in the map, and the clouds may animate — the
## house rule bans randomness, not motion. Colors come from the Palette
## constants (§3), never local duplicates.

@export var drift_speed := 6.0
@export var bob_speed := 0.35
@export var bob_amplitude := 4.0

var _layers: Array[ParallaxLayer] = []


func _ready() -> void:
	layer = -1
	# Near bank (§7): motion (0.08, 0.04), 20 cumuli r 150–260, full paint.
	_add_layer(Vector2(0.08, 0.04), _painter(20, 150.0, 260.0, 1.0, 0.0))
	# Far bank (§7): motion (0.05, 0.02), 14 cumuli r 60–110 at α 0.55,
	# lerped 0.4 toward HAZE_CREAM — depth behind the near bank.
	_add_layer(Vector2(0.05, 0.02), _painter(14, 60.0, 110.0, 0.55, 0.4))


func _process(delta: float) -> void:
	for layer_node: ParallaxLayer in _layers:
		layer_node.motion_offset.x += drift_speed * delta


func _add_layer(motion_scale: Vector2, painter: Node2D) -> void:
	var layer_node := ParallaxLayer.new()
	layer_node.motion_scale = motion_scale
	add_child(layer_node)
	layer_node.add_child(painter)
	_layers.append(layer_node)


func _painter(
	count: int, radius_lo: float, radius_hi: float, alpha: float, haze_mix: float
) -> Node2D:
	var painter := CumulusPainter.new()
	painter.count = count
	painter.radius_lo = radius_lo
	painter.radius_hi = radius_hi
	painter.paint_alpha = alpha
	painter.haze_mix = haze_mix
	painter.bob_speed = bob_speed
	painter.bob_amplitude = bob_amplitude
	return painter


## One depth bank (§7): hash-placed cumuli — a shaded base under a lit cream
## top with side lobes, plus a wide flat cool underside ellipse, bobbing on
## a time-based per-cumulus sine.
class CumulusPainter:
	extends Node2D

	var count := 20
	var radius_lo := 150.0
	var radius_hi := 260.0
	var paint_alpha := 1.0
	var haze_mix := 0.0
	var bob_speed := 0.35
	var bob_amplitude := 4.0
	var _time := 0.0

	func _process(delta: float) -> void:
		_time += delta
		queue_redraw()

	func _draw() -> void:
		for i in range(count):
			# The existing index-hash idiom (§7), retuned ranges: x −3200…4800,
			# y 720…1700, main radius within the bank's band.
			var x := -3200.0 + float((i * 521) % 8000)
			var y := 720.0 + float((i * 331) % 980)
			var r := radius_lo + float((i * 97) % int(radius_hi - radius_lo))
			var bob := sin(_time * bob_speed + _hash(i, 1) * TAU) * bob_amplitude
			_cumulus(Vector2(x, y + bob), r, i)

	func _cumulus(center: Vector2, r: float, i: int) -> void:
		var lit := Palette.CLOUD_CREAM_LIGHT.lerp(Palette.HAZE_CREAM, haze_mix)
		var shade := Palette.CLOUD_CREAM_SHADE.lerp(Palette.HAZE_CREAM, haze_mix)
		var cool := Palette.CLOUD_BLUE.lerp(Palette.HAZE_CREAM, haze_mix)
		# Wide flat sky-shadowed underside: α 0.18, r×1.25 at +r×0.45 (§7).
		_ellipse(
			center + Vector2(0.0, r * 0.45), r * 1.25, r * 0.5, Color(cool, 0.18 * paint_alpha)
		)
		# Shaded base offset +r×0.35, lit top slightly smaller so the shade
		# reads as a crescent, then 2–4 hash-placed side lobes.
		draw_circle(center + Vector2(0.0, r * 0.35), r, Color(shade, paint_alpha))
		draw_circle(center, r * 0.9, Color(lit, paint_alpha))
		var lobes := 2 + int(_hash(i, 2) * 3.0)
		for lobe in range(lobes):
			var h1 := _hash(i + lobe * 3, 4)
			var h2 := _hash(i + lobe * 7, 5)
			var radius := r * (0.55 + h1 * 0.2)
			var offset := Vector2((h2 - 0.5) * 1.4 * r, (0.1 + h1 * 0.2) * r)
			draw_circle(center + offset, radius, Color(lit, paint_alpha))

	func _ellipse(pos: Vector2, rx: float, ry: float, color: Color) -> void:
		draw_set_transform(pos, 0.0, Vector2(1.0, ry / rx))
		draw_circle(Vector2.ZERO, rx, color)
		draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)

	func _hash(i: int, salt: int) -> float:
		return fposmod(sin(float(i) * 12.9898 + float(salt) * 78.233) * 43758.5453, 1.0)

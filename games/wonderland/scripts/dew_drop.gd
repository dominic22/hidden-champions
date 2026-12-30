extends Area2D
## A dew drop — round 6's coin-analog: a pale sunlit bead bobbing on an
## absolute-phase sine (the moving-platform idiom, no clocks — physics-tick
## time, frame-exact under fixed fps), its phase locked to the drop's own
## x (the painterly jitter idiom), so a trail shimmers as a wave. The bob
## is paint-only: the pickup circle never moves, so paint ≡ collision.
## Swept up by a walk or a hop, the drop counts itself in GameState,
## rings the world-sings chime, bursts a little deterministic sparkle,
## and is gone until restart — hearts are NEVER restored (dew is pure
## flourish; records stay the completion collectible).

const BOB_PERIOD := 2.2
const BOB_AMP := 3.0
# The position-locked phase — every drop bobs on its own x, so no two
# drops in a trail swing in step (deterministic per placement).
const PHASE_LOCK := 0.35
# The teardrop's tail — built once, drawn every frame (the hearts row's
# triangle rule: a packed array is not a constant expression).
var _tail := PackedVector2Array([Vector2(-1.5, -2.8), Vector2(1.5, -2.8), Vector2(0.0, -6.4)])

var _time := 0.0


func _ready() -> void:
	add_to_group(&"dew")
	body_entered.connect(_on_body_entered)


func _physics_process(delta: float) -> void:
	_time += delta
	queue_redraw()


func _draw() -> void:
	# The bob rides a draw transform — the r-8 pickup circle stays honest
	# at the node's own spot, so a swept walk always reads the same reach.
	var bob := sin(TAU * _time / BOB_PERIOD + global_position.x * PHASE_LOCK) * BOB_AMP
	draw_set_transform(Vector2(0.0, bob), 0.0, Vector2.ONE)
	# A soft dew halo behind the bead.
	draw_circle(Vector2.ZERO, 6.5, Color(Palette.EMERALD_BRIGHT, 0.3))
	# The bead with its teardrop tail.
	draw_circle(Vector2.ZERO, 4.2, Palette.EMERALD_BRIGHT)
	draw_colored_polygon(_tail, Palette.EMERALD_BRIGHT)
	# The dew specular — a pale glint on the bead.
	draw_circle(Vector2(-1.2, -1.2), 1.4, Palette.EMERALD_BRIGHT.lerp(Color.WHITE, 0.55))
	draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)


func _on_body_entered(body: Node2D) -> void:
	# The vinyl-record pickup flow: count, chime, sparkle, gone.
	if body.is_in_group("player"):
		GameState.collect_dew()
		Audio.play_dew()
		var burst: Node2D = DewBurst.new()
		get_parent().add_child(burst)
		burst.global_position = global_position
		queue_free()


class DewBurst:
	extends Node2D
	## The pickup sparkle: pale dew sparks radiating out and drifting up,
	## fading as they go — deterministic, the spark directions phase-
	## locked to the pickup spot's own x (the jitter idiom, never randf).
	## Self-frees when done.

	const LIFE := 0.4

	var _time := 0.0

	func _process(delta: float) -> void:
		_time += delta
		queue_redraw()
		if _time >= LIFE:
			queue_free()

	func _draw() -> void:
		var t := _time / LIFE
		var fade := 1.0 - t
		var jitter := sin(global_position.x * 12.9898) * 0.5
		for i in range(6):
			var angle := TAU * i / 6.0 + jitter
			var dist := 3.0 + t * 14.0
			var pos := Vector2(cos(angle), sin(angle) * 0.75) * dist
			draw_circle(pos, 1.6 * (1.0 - t * 0.5), Color(Palette.EMERALD_BRIGHT, fade))
		# A pale glint at the heart, drifting up.
		draw_circle(Vector2(0.0, -t * 4.0), 1.8 * fade, Color(Palette.STONE_GREY, fade))

extends Control
## The completion card's golden bloom (design §3.5):
## wonder_flower.gd's crown quoted in miniature — six BERET_YELLOW petals
## around a TUNIC_CREAM heart, breathing gently — plus three twinkling
## four-point sparkles. The game's most joyful moment, in miniature.

const BLOOM_CENTER := Vector2(220.0, 38.0)
const BLOOM_SCALE := 1.15
const PETAL_RING := 6.2
const PETAL_RADIUS := 4.0
const ACCENT_RING := 8.4
const ACCENT_RADIUS := 1.6
const ACCENT_ALPHA := 0.85
const HEART_RADIUS := 3.6
const BREATHE_HZ := 1.6
const BREATHE_AMP := 0.04
const TWINKLE_HZ := 2.0
const TWINKLE_PHASE := 2.1
const SPARKLE_OFFSETS := [Vector2(-46.0, 6.0), Vector2(0.0, -22.0), Vector2(46.0, 6.0)]
const SPARKLE_ARM := 4.5

var reduced_motion := false

var _time := 0.0


func _process(delta: float) -> void:
	# Breathing and twinkles are idle loops — frozen at phase 0 under
	# reduced motion (design §5).
	if not reduced_motion:
		_time += delta
	queue_redraw()


func _draw() -> void:
	var breathe := 1.0
	if not reduced_motion:
		breathe = 1.0 + sin(_time * BREATHE_HZ) * BREATHE_AMP
	draw_set_transform(BLOOM_CENTER, 0.0, Vector2.ONE * (BLOOM_SCALE * breathe))
	for i in range(6):
		var dir := Vector2(cos(TAU * i / 6.0), sin(TAU * i / 6.0))
		draw_circle(dir * PETAL_RING, PETAL_RADIUS, Palette.BERET_YELLOW)
		draw_circle(dir * ACCENT_RING, ACCENT_RADIUS, Color(Palette.BERET_YELLOW, ACCENT_ALPHA))
	draw_circle(Vector2.ZERO, HEART_RADIUS, Palette.TUNIC_CREAM)
	draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)
	for i in range(3):
		var pos: Vector2 = BLOOM_CENTER + SPARKLE_OFFSETS[i]
		var twinkle := 0.35 + 0.45 * (0.5 + 0.5 * sin(_time * TWINKLE_HZ + i * TWINKLE_PHASE))
		var color := Color(Palette.BERET_YELLOW, twinkle)
		if i != 1:
			color = Color(Palette.TUFT_YELLOW, twinkle)
		draw_line(
			pos + Vector2(0.0, -SPARKLE_ARM), pos + Vector2(0.0, SPARKLE_ARM), color, 1.6, true
		)
		draw_line(
			pos + Vector2(-SPARKLE_ARM, 0.0), pos + Vector2(SPARKLE_ARM, 0.0), color, 1.6, true
		)

extends Area2D
## A Wonder flower pickup (visuals/04-wonders.png): grants a lasting
## wonder (round 3: no expiry — until replaced, death, or restart).
## Strength is golden — the wonder of tremendous power. Embers is
## crimson with a flame-gold heart (visuals/06-puzzle-embers.png).
## Bloom colors come from the KIND_COLORS table keyed by wonder_name.

const KIND_COLORS := {
	&"strength":
	{
		"petals": Palette.BERET_YELLOW,
		"heart": Palette.TUNIC_CREAM,
		"glow": Color(0.95, 0.85, 0.35, 0.25),
	},
	&"embers":
	{
		"petals": Palette.EMBER_RED,
		"heart": Palette.FLAME_GOLD,
		"glow": Color(1.0, 0.45, 0.1, 0.3),
	},
}
const FALLBACK_KIND := &"strength"
const WONDER_BURST := preload("res://scripts/wonder_burst.gd")
const PAINTED := preload("res://scripts/painted_prop.gd")
const BLOOM_ANCHOR := Vector2(48.0, 110.0)

@export var wonder_name: StringName = &"strength"

var _time := 0.0
var _painted: Texture2D
var _paint_checked := false


func _ready() -> void:
	body_entered.connect(_on_body_entered)


func _process(delta: float) -> void:
	_time += delta
	rotation = sin(_time * 2.0) * 0.1
	queue_redraw()


func _draw() -> void:
	var kind := _kind_colors()
	var petals: Color = kind["petals"]
	var heart: Color = kind["heart"]
	var glow: Color = kind["glow"]
	# Breathing soft glow behind the bloom.
	var breathe := 1.0 + sin(_time * 1.6) * 0.08
	draw_circle(Vector2(0.0, -14.0), 15.0 * breathe, glow)
	if _paint() != null:
		# Bloom center at canvas (48, 110) lands on the node-local bloom.
		draw_texture(_painted, Vector2(0.0, -14.0) - BLOOM_ANCHOR)
		var sparkle := 0.6 + sin(_time * 3.0) * 0.4
		draw_circle(Vector2(-1.2, -15.4), 0.7, Color(1.0, 1.0, 0.95, sparkle))
		return
	# Stem, gently curved, with two leaves.
	draw_line(Vector2(0, 6), Vector2(0, -6), Palette.SAGE_GREEN, 3.0)
	draw_circle(Vector2(-3.5, 1.0), 2.4, Palette.SAGE_GREEN)
	draw_circle(Vector2(-5.0, -0.5), 1.5, Color(0.36, 0.50, 0.34))
	draw_circle(Vector2(3.5, 3.0), 2.2, Palette.SAGE_GREEN)
	# Petal crown: an outer ring of six plus an inner ring of five, rotated
	# half a step — layered like the reference's painted blooms.
	var bloom := Vector2(0.0, -14.0)
	for i in range(6):
		var angle := TAU * i / 6.0 + sin(_time * 1.6) * 0.05
		draw_circle(bloom + Vector2(cos(angle), sin(angle)) * 5.6, 4.0, petals)
		draw_circle(
			bloom + Vector2(cos(angle), sin(angle)) * 7.4, 1.6, petals.lerp(Color.WHITE, 0.15)
		)
	var inner := petals.lerp(Color(1.0, 1.0, 1.0, 1.0), 0.18)
	for i in range(5):
		var angle := TAU * (i + 0.5) / 5.0
		draw_circle(bloom + Vector2(cos(angle), sin(angle)) * 3.4, 3.0, inner)
	# The heart: a two-tone gradient with a dew sparkle.
	draw_circle(bloom, 3.6, heart)
	draw_circle(bloom + Vector2(0.5, 0.5), 2.4, heart.lerp(Color(1.0, 1.0, 0.9), 0.25))
	var sparkle := 0.6 + sin(_time * 3.0) * 0.4
	draw_circle(bloom + Vector2(-1.2, -1.4), 0.7, Color(1.0, 1.0, 0.95, sparkle))


func _on_body_entered(body: Node2D) -> void:
	if body.is_in_group("player"):
		GameState.start_wonder(wonder_name)
		Audio.play_wonder()
		var burst: Node2D = WONDER_BURST.new()
		burst.burst_color = _kind_colors()["petals"]
		get_parent().add_child(burst)
		burst.global_position = global_position
		queue_free()


func _kind_colors() -> Dictionary:
	return KIND_COLORS.get(wonder_name, KIND_COLORS[FALLBACK_KIND])


func _paint() -> Texture2D:
	if not _paint_checked:
		_paint_checked = true
		var path := "res://assets/props/flower_%s.png" % String(wonder_name)
		_painted = PAINTED.load_texture(path)
	return _painted

extends Area2D
## A Wonder flower pickup (visuals/04-wonders.png): grants a temporary
## wonder. Strength is golden — the wonder of tremendous power. Embers is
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

@export var wonder_name: StringName = &"strength"
@export var duration := 8.0

var _time := 0.0


func _ready() -> void:
	body_entered.connect(_on_body_entered)


func _process(delta: float) -> void:
	_time += delta
	rotation = sin(_time * 2.0) * 0.1


func _draw() -> void:
	var kind := _kind_colors()
	# Soft glow behind the bloom.
	draw_circle(Vector2(0.0, -14.0), 14.0, kind["glow"])
	# Stem and leaves.
	draw_line(Vector2(0, 6), Vector2(0, -6), Palette.SAGE_GREEN, 3.0)
	draw_circle(Vector2(-3.0, 1.0), 2.2, Palette.SAGE_GREEN)
	draw_circle(Vector2(3.0, 3.0), 2.2, Palette.SAGE_GREEN)
	# Petal ring around the heart.
	for i in range(6):
		var angle := TAU * i / 6.0
		draw_circle(
			Vector2(0.0, -14.0) + Vector2(cos(angle), sin(angle)) * 5.0, 4.0, kind["petals"]
		)
	draw_circle(Vector2(0.0, -14.0), 3.4, kind["heart"])


func _on_body_entered(body: Node2D) -> void:
	if body.is_in_group("player"):
		GameState.start_wonder(wonder_name, duration)
		Audio.play_wonder()
		var burst: Node2D = WONDER_BURST.new()
		burst.burst_color = _kind_colors()["petals"]
		get_parent().add_child(burst)
		burst.global_position = global_position
		queue_free()


func _kind_colors() -> Dictionary:
	return KIND_COLORS.get(wonder_name, KIND_COLORS[FALLBACK_KIND])

extends Area2D
## A Wonder flower pickup (visuals/04-wonders.png): grants a temporary
## wonder. Strength is golden — the wonder of tremendous power.

@export var wonder_name: StringName = &"strength"
@export var duration := 8.0

var _time := 0.0


func _ready() -> void:
	body_entered.connect(_on_body_entered)


func _process(delta: float) -> void:
	_time += delta
	rotation = sin(_time * 2.0) * 0.1


func _draw() -> void:
	# Soft golden glow behind the bloom.
	draw_circle(Vector2(0.0, -14.0), 14.0, Color(0.95, 0.85, 0.35, 0.25))
	# Stem and leaves.
	draw_line(Vector2(0, 6), Vector2(0, -6), Palette.SAGE_GREEN, 3.0)
	draw_circle(Vector2(-3.0, 1.0), 2.2, Palette.SAGE_GREEN)
	draw_circle(Vector2(3.0, 3.0), 2.2, Palette.SAGE_GREEN)
	# Petal ring with a cream heart.
	for i in range(6):
		var angle := TAU * i / 6.0
		draw_circle(
			Vector2(0.0, -14.0) + Vector2(cos(angle), sin(angle)) * 5.0, 4.0, Palette.BERET_YELLOW
		)
	draw_circle(Vector2(0.0, -14.0), 3.4, Palette.TUNIC_CREAM)


func _on_body_entered(body: Node2D) -> void:
	if body.is_in_group("player"):
		GameState.start_wonder(wonder_name, duration)
		Audio.play_wonder()
		queue_free()

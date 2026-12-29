extends Area2D
## Wonder of Embers projectile (visuals/06-puzzle-embers.png): flies straight
## at a constant speed — no gravity, no bounce — so torch aiming stays
## readable and headless tests stay frame-exact ("puzzle keys first").
## Routing: player bodies are passed through, critters pop (the ball is
## spent on the kill — no pierce), thorn gates burn, torch areas light, any
## other solid body despawns the fireball. Collision stays on the
## repo-wide default layer/mask 1 — the player is excluded by group, not mask.

const PAINTED := preload("res://scripts/painted_prop.gd")
const PAINT_PATH := "res://assets/props/fireball.png"

@export var speed := 420.0
@export var lifetime := 1.2

var direction := Vector2.RIGHT

var _age := 0.0
var _flicker := 0.0
var _painted: Texture2D
var _paint_checked := false


func _ready() -> void:
	body_entered.connect(_on_body_entered)
	area_entered.connect(_on_area_entered)


func _physics_process(delta: float) -> void:
	position += direction * speed * delta
	_age += delta
	if _age >= lifetime:
		queue_free()


func _process(delta: float) -> void:
	_flicker += delta
	queue_redraw()


func _draw() -> void:
	# Flame gold core, dark orange mid, translucent crimson halo with a flicker.
	var halo := 7.0 + sin(_flicker * 30.0) * 0.8
	draw_circle(Vector2.ZERO, halo, Color(Palette.EMBER_RED, 0.45))
	if _paint() != null:
		PAINTED.draw_centered(self, _painted)
		return
	draw_circle(Vector2.ZERO, 5.0, Palette.EMBER_ORANGE)
	draw_circle(Vector2.ZERO, 3.0, Palette.FLAME_GOLD)


func _paint() -> Texture2D:
	if not _paint_checked:
		_paint_checked = true
		_painted = PAINTED.load_texture(PAINT_PATH)
	return _painted


func _on_body_entered(body: Node2D) -> void:
	if body.is_in_group("player"):
		return
	if body.is_in_group("critter"):
		# The ball is spent on the kill — a fireball never pierces.
		body.die()
		queue_free()
		return
	if body.is_in_group("thorns"):
		body.burn()
		queue_free()
		return
	queue_free()


func _on_area_entered(area: Area2D) -> void:
	if area.is_in_group("torch"):
		area.light()
		queue_free()
	# Other areas (plinth, flowers, records) are not solid to fire.

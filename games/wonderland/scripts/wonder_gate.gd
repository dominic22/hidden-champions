extends Area2D
## The Wonder Gate (visuals/03-key-art.png): the painted stone arch that ends
## level 01. The trigger spans the full play height — a max jump (apex ≈68px)
## cannot clear it — so stepping through always completes the run. The
## completion state lives in GameState; the overlay that follows is E5 scope.

const PILLAR_X := 46.0
const PILLAR_W := 22.0
const PILLAR_H := 160.0
const GROUND_Y := 100.0
const PAINTED := preload("res://scripts/painted_prop.gd")
const PAINT_PATH := "res://assets/props/wonder_gate.png"

var _painted: Texture2D
var _paint_checked := false


func _ready() -> void:
	body_entered.connect(_on_body_entered)


func _on_body_entered(body: Node2D) -> void:
	if body.is_in_group("player"):
		GameState.complete_level()


func _draw() -> void:
	# The glow of the vista opening beyond the arch.
	draw_circle(Vector2(0.0, 10.0), 44.0, Color(Palette.FLAME_GOLD, 0.10))
	draw_circle(Vector2(0.0, 10.0), 28.0, Color(Palette.FLAME_GOLD, 0.08))
	if _paint() != null:
		PAINTED.draw_bottom_center(self, _painted, Vector2(0.0, GROUND_Y))
		return
	# Stone pillars with cap and base stones.
	for side: float in [-1.0, 1.0]:
		var px := side * PILLAR_X
		draw_rect(
			Rect2(px - PILLAR_W / 2.0, GROUND_Y - PILLAR_H, PILLAR_W, PILLAR_H), Palette.TUNIC_CREAM
		)
		draw_rect(Rect2(px - 15.0, GROUND_Y - PILLAR_H - 12.0, 30.0, 12.0), Palette.TUNIC_CREAM)
		draw_rect(Rect2(px - 14.0, GROUND_Y - 10.0, 28.0, 10.0), Palette.BOOT_BROWN)
		# Shading on the inner face and moss at the base.
		draw_line(
			Vector2(px - side * (PILLAR_W / 2.0), GROUND_Y - PILLAR_H),
			Vector2(px - side * (PILLAR_W / 2.0), GROUND_Y),
			Color(Palette.BOOT_BROWN, 0.5),
			3.0
		)
		draw_circle(Vector2(px, GROUND_Y - 4.0), 3.0 + side, Palette.SAGE_GREEN)
	# The arch band between the pillar tops, with a golden keystone.
	draw_arc(
		Vector2(0.0, GROUND_Y - PILLAR_H - 12.0), PILLAR_X, PI, TAU, 24, Palette.TUNIC_CREAM, 10.0
	)
	draw_circle(Vector2(0.0, GROUND_Y - PILLAR_H - 12.0 - PILLAR_X + 4.0), 6.0, Palette.FLAME_GOLD)


func _paint() -> Texture2D:
	if not _paint_checked:
		_paint_checked = true
		_painted = PAINTED.load_texture(PAINT_PATH)
	return _painted

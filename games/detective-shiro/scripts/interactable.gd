class_name Interactable
extends Area2D
## A world interact target: a circle the player can stand in. Tracks
## in-range state via physics body detection (the player carries the
## "player" group); the player polls `interact` and calls `interact()` on
## the nearest in-range Interactable — polled input, test-friendly.

signal interacted

@export var radius := 70.0

## True while the player stands inside the circle.
var in_range := false


func _ready() -> void:
	add_to_group("interactable")
	var col := CollisionShape2D.new()
	var circle := CircleShape2D.new()
	circle.radius = radius
	col.shape = circle
	add_child(col)
	body_entered.connect(_on_body_entered)
	body_exited.connect(_on_body_exited)


func _on_body_entered(body: Node2D) -> void:
	if body.is_in_group("player"):
		in_range = true


func _on_body_exited(body: Node2D) -> void:
	if body.is_in_group("player"):
		in_range = false


## The player-facing verb. Subclasses connect their behavior to `interacted`.
func interact() -> void:
	interacted.emit()

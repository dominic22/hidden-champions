extends ParallaxBackground
## The cloud sea under the floating island: code-drawn soft blobs on a
## slow parallax layer, drifting east. Blob positions are a pure function
## of their index (determinism house rule — no randf). Placeholder colors
## for the graybox; task 4's palette pass retunes them from the key art.

@export var drift_speed := 6.0

var _layer: ParallaxLayer


func _ready() -> void:
	layer = -1
	_layer = ParallaxLayer.new()
	_layer.motion_scale = Vector2(0.08, 0.04)
	add_child(_layer)
	var painter := CloudPainter.new()
	_layer.add_child(painter)


func _process(delta: float) -> void:
	_layer.motion_offset.x += drift_speed * delta


## Draws the cloud blobs: a light cream top with a shaded underside, in a
## wide band south of (below) the island rim.
class CloudPainter:
	extends Node2D
	const CLOUD_LIGHT := Color(0.945, 0.910, 0.863)
	const CLOUD_SHADE := Color(0.840, 0.812, 0.765)
	const BLOB_COUNT := 26

	func _draw() -> void:
		for i in range(BLOB_COUNT):
			var pos := Vector2(-3000.0 + float((i * 521) % 7600), 750.0 + float((i * 331) % 850))
			var radius := 170.0 + float((i * 97) % 170)
			draw_circle(pos + Vector2(0.0, radius * 0.35), radius, CLOUD_SHADE)
			draw_circle(pos, radius, CLOUD_LIGHT)

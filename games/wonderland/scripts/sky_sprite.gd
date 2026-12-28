extends Sprite2D
## Level sky wash. When assets/backdrop/sky.png exists it replaces the
## scene gradient; the drifting clouds stay code-drawn on the layer above.

const SKY_PATH := "res://assets/backdrop/sky.png"


func _ready() -> void:
	if ResourceLoader.exists(SKY_PATH):
		texture = load(SKY_PATH)

extends Node2D
## Garden Gatekeeper assembly (visuals/05-puzzle-strength.png):
## grab the Strength wonder, push the mossy boulder onto the rune plinth,
## and the vine gate opens.

@onready var _plinth: Area2D = $Plinth
@onready var _gate: StaticBody2D = $Gate


func _ready() -> void:
	_plinth.solved.connect(_gate.open)

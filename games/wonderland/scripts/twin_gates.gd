extends Node2D
## Twin Gates assembly (zone 7): the Embers wonder burns the thorn gate,
## then the Strength wonder pushes the boulder onto the rune plinth to
## raise the vine gate — two wonders, strictly sequential (picking either
## flower overwrites the active wonder, so the gate order forces the solve
## order). The thorn gate self-reacts to fireballs like the Bloomstone one.

@onready var _plinth: Area2D = $Plinth
@onready var _gate: StaticBody2D = $VineGate


func _ready() -> void:
	_plinth.solved.connect(_gate.open)

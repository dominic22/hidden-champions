extends Node2D
## Lantern Hollow assembly (zone 8): four torch stands — three on the ground
## and one on the hop-up platform — and a vine gate. Each torch lights once
## and stays lit (idempotent), so progress is never lost; when all four have
## fired their `lit` signal the vine gate opens. The hollow stays
## soft-lock-free by construction: the level's two Embers flowers
## (EmbersFlower8a/8b) give a second window if the first is wasted.

const TORCH_COUNT := 4

var _lit_count := 0

@onready var _gate: StaticBody2D = $VineGate


func _ready() -> void:
	for torch in [$Torch1, $Torch2, $Torch3, $Torch4]:
		torch.lit.connect(_on_torch_lit)


func _on_torch_lit() -> void:
	_lit_count += 1
	if _lit_count >= TORCH_COUNT:
		_gate.open()

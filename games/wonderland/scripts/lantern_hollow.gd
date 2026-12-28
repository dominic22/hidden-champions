extends Node2D
## Lantern Hollow assembly (zone 8): four torch stands — three on the ground
## and one on the hop-up platform — and a vine gate, now an order chain:
## the flames must catch in the gold-pipped order, Torch1 through Torch4.
## An in-order flame advances the chain; the fourth opens the gate and
## freezes the chain — the latch, on top of gate.gd's structural
## open-latch. An out-of-order flame catches and gutters within the same
## frame it lands, and every lit stand goes out with it: the board resets
## to zero. No timers anywhere (user decision) — the chain is state, not
## a clock — and it stays soft-lock-free: the level's two permanent Embers
## flowers (EmbersFlower8a/8b) always offer another shot.

const TORCH_COUNT := 4

var _next := 0
var _opened := false

@onready var _gate: StaticBody2D = $VineGate
@onready var _torches: Array[Area2D] = [$Torch1, $Torch2, $Torch3, $Torch4]


func _ready() -> void:
	for i in _torches.size():
		_torches[i].lit.connect(_on_torch_lit.bind(i))


func _on_torch_lit(index: int) -> void:
	# The chain is frozen once the gate stands open.
	if _opened:
		return
	if index != _next:
		# Out of order: the offender's flame catches and gutters within
		# the same frame — it is lit when this handler runs, so the
		# sweep snuffs it too — and every lit stand goes out with it.
		for torch in _torches:
			torch.snuff()
		_next = 0
		return
	_next += 1
	if _next >= TORCH_COUNT:
		_opened = true
		_gate.open()

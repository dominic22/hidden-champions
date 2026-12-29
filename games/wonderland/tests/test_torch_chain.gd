extends SceneTree
## Headless test: the Lantern Hollow order chain, synthetic — the hollow
## standalone with direct light() calls, no fireballs: an out-of-order
## flame is snuffed within the frame it catches and the board resets,
## the in-order run 1-2-3-4 opens the vine gate with its collision
## disabled, and post-open the chain is frozen — a forced snuff-and-relit
## stands without a gutter, every flame holding and the gate with it.
## Run: godot --headless --path games/wonderland --fixed-fps 60
##      -s res://tests/test_torch_chain.gd

var _failures := 0
var _lit_signals := 0


func _initialize() -> void:
	await _run()


func _run() -> void:
	var hollow: Node2D = load("res://scenes/puzzle/lantern_hollow.tscn").instantiate()
	root.add_child(hollow)
	await physics_frame
	await physics_frame

	var torches: Array[Area2D] = [
		hollow.get_node("Torch1"),
		hollow.get_node("Torch2"),
		hollow.get_node("Torch3"),
		hollow.get_node("Torch4"),
	]
	var vine: StaticBody2D = hollow.get_node("VineGate")
	for torch in torches:
		torch.lit.connect(_on_torch_lit)

	# (a) Torch2 first is out of order: its flame catches and gutters
	# within the frame — the board stays clean, the gate closed.
	torches[1].light()
	_check(
		(
			not torches[0].is_lit
			and not torches[1].is_lit
			and not torches[2].is_lit
			and not torches[3].is_lit
			and not vine.is_open
			and _lit_signals == 1
		),
		"(a) an out-of-order flame is snuffed and the board resets"
	)

	# (b) the in-order run: 1, 2, 3, 4 — the fourth opens the gate and
	# its collision disables.
	for torch in torches:
		torch.light()
	await physics_frame
	await physics_frame
	_check(
		(
			torches[0].is_lit
			and torches[1].is_lit
			and torches[2].is_lit
			and torches[3].is_lit
			and vine.is_open
			and vine.get_node("CollisionShape2D").disabled
		),
		"(b) the in-order run opens the vine gate (collision off)"
	)

	# (c) post-open the chain is frozen: a snuffed-and-relit torch's
	# flame stands with no gutter — the hollow ignores its lit signal,
	# every other torch keeps its flame, and the gate stays open. The
	# snuff is forced directly because no gameplay path can snuff past
	# the latch — the freeze is defensive depth, and this pins it.
	torches[0].snuff()
	torches[0].light()
	_check(
		(
			_lit_signals == 6
			and vine.is_open
			and torches[0].is_lit
			and torches[1].is_lit
			and torches[2].is_lit
			and torches[3].is_lit
		),
		"(c) post-open the chain is frozen — a relit flame stands, no gutter"
	)

	if _failures == 0:
		print("TORCH CHAIN PASS")
		quit(0)
	else:
		quit(1)


func _check(ok: bool, msg: String) -> void:
	if ok:
		print("ok - " + msg)
	else:
		_failures += 1
		push_error("FAILED - " + msg)
		print("FAILED - " + msg)


func _on_torch_lit() -> void:
	_lit_signals += 1

extends Node2D
## InteractPrompt — the diegetic sticky note (design/ui/design.md §7): a
## taped note pinned in the world above the nearest in-range Interactable,
## street zoom only. The four visibility rules re-check every physics frame;
## the verb comes from the target's class (no Interactable edits), the lift
## from the §7 name-keyed dict. The pop-in and idle bob are pausable-time
## functions; while the notebook holds the world the guard branch hides the
## note (rule 4) instead of freezing it under the dim — the one deviation
## from the design's "default (pausable)" table row, made so rule 4 can
## actually fire while the tree is paused (the locked defensive guard).

# §7 constants — grep-pinned verbatim.
const PROMPT_SIZE := Vector2(92, 44)
const PROMPT_LIFTS := {
	"Aoi": 152.0, "WaitSpotWest": 158.0, "WaitSpotEast": 158.0, "NoticePoint": 72.0
}
const PROMPT_LIFT_DEFAULT := 120.0
const PROMPT_TAPE_SIZE := Vector2(40, 12)
const PROMPT_KEYCAP_SIZE := 22.0
## §9: collapses bobs to 0 and the pop to a crossfade.
const REDUCED_MOTION := false

@export var camera_path: NodePath

## The current target's verb — queryable by the suite.
var verb := ""

var _target: Interactable
var _time := 0.0
var _pop := 1.0
var _pop_tween: Tween
var _camera


func _ready() -> void:
	_camera = get_node_or_null(camera_path)
	visible = false


func _physics_process(delta: float) -> void:
	# The locked defensive pause guard (§7): a paused tree means the notebook
	# is open — rule 4 hides the note rather than freezing it under the dim.
	if get_tree().paused:
		visible = false
		return
	# Rules 1–3 gate before the scan: no target hunting while a conversation
	# is live, the book is open, or the camera is off the street preset —
	# the distance scan only runs when the note can actually show.
	if (
		DialogueRunner.is_active
		or GameState.notebook_open
		or _camera == null
		or _camera.preset != 0
	):
		visible = false
		return
	_time += delta
	var target := _nearest_in_range()
	if target != _target:
		_retarget(target)
	visible = target != null
	if not visible:
		return
	global_position = target.global_position + Vector2(0.0, -_lift_for(target))
	queue_redraw()


## Same nearest-wins loop as player.gd's _try_interact, measured from Shiro.
func _nearest_in_range() -> Interactable:
	var player := get_tree().get_first_node_in_group("player") as Node2D
	if player == null:
		return null
	var best: Interactable = null
	var best_dist := INF
	for node: Node in get_tree().get_nodes_in_group("interactable"):
		var it := node as Interactable
		if it == null or not it.in_range:
			continue
		var dist := player.global_position.distance_squared_to(it.global_position)
		if dist < best_dist:
			best_dist = dist
			best = it
	return best


func _retarget(target: Interactable) -> void:
	_target = target
	if target == null:
		verb = ""
		return
	verb = "Talk" if target is TownNPC else ("Wait..." if target is WaitSpot else "Look")
	if _pop_tween != null:
		_pop_tween.kill()
	_pop = 0.0
	_pop_tween = create_tween()
	(
		_pop_tween
		. tween_method(_set_pop, 0.0, 1.0, 0.15 if REDUCED_MOTION else 0.18)
		. set_trans(Tween.TRANS_BACK)
		. set_ease(Tween.EASE_OUT)
	)


func _set_pop(v: float) -> void:
	_pop = v


func _lift_for(target: Node) -> float:
	return float(PROMPT_LIFTS.get(target.name, PROMPT_LIFT_DEFAULT))


func _draw() -> void:
	# Note-local space is centered on the node (mockup drawNote): the note
	# spans (-46, -22)..(46, 22), the tail points at the target below.
	var bob := 0.0 if REDUCED_MOTION else sin(_time * TAU * 1.4) * 2.5
	var sway := -2.0 if REDUCED_MOTION else -2.0 + 1.5 * sin(_time * TAU * 0.9)
	var s := 1.0 if REDUCED_MOTION else lerpf(0.6, 1.0, _pop)
	draw_set_transform(Vector2(0.0, bob), deg_to_rad(sway), Vector2(s, s))
	# Tail triangle into the target (drawn under the note, same tape paper).
	var tail := PackedVector2Array([Vector2(-7, 20), Vector2(7, 20), Vector2(0, 33)])
	draw_colored_polygon(tail, Palette.TAPE_YELLOW)
	draw_polyline(tail + PackedVector2Array([tail[0]]), Palette.INK, 2.0, true)
	# The note body: 92x44 sticky, radius 6, 2 px wobbly ink border.
	var path := Doodle.wobbly_rounded_rect(Rect2(-46, -22, 92, 44), 6.0, 1.5, 90.0, 0.3)
	draw_colored_polygon(path, Palette.TAPE_YELLOW)
	draw_polyline(path + PackedVector2Array([path[0]]), Palette.INK, 2.0, true)
	Doodle.tape(self, Vector2(0, -24), 40, 12, -4.0, Palette.TAPE_ROSE)
	var font := ThemeDB.fallback_font
	draw_string(font, Vector2(-38, 5.5), verb, HORIZONTAL_ALIGNMENT_LEFT, -1, 16, Palette.INK)
	Doodle.keycap(self, 20, -11, PROMPT_KEYCAP_SIZE, "E")
	draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)

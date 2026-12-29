extends Node
## The Case of the Missing Ground — the tutorial case's beat flow (concept
## §8 anatomy, linear for v0; the drag-deduction page is a later roadmap
## pass): notice → note → talk → gate → deduce → reveal, one Star Fragment.
## Re-triggering a consumed beat repeats a flavor line and changes nothing
## (idempotency is the GameState contract). Draft kid-voice lines; task 8's
## design cycle may polish the wording.

const CASE_ID := &"missing-ground"
const CASE_TITLE := "The Case of the Missing Ground"
const CLUE_NO_GROUND := "No ground under Soramachi"
const CLUE_BAKERY_ON_TIME := "Bakery opened on time"

enum Beat { UNNOTICED, NOTICED, TALKED, GATE_SEEN, DEDUCED, REVEALED }

enum Pending { NONE, NOTICE, DEDUCE }

@export var notice_path: NodePath
@export var aoi_path: NodePath
@export var shiro_path: NodePath
@export var shutter_path: NodePath
@export var visual_path: NodePath

## The current beat in the flow.
var beat := Beat.UNNOTICED

var _pending := Pending.NONE

@onready var _notice: Interactable = get_node(notice_path)
@onready var _aoi: Interactable = get_node(aoi_path)
@onready var _shiro: CharacterBody2D = get_node(shiro_path)
@onready var _shutter: Node = get_node(shutter_path)
@onready var _visual: Node2D = get_node(visual_path)


func _ready() -> void:
	_notice.interacted.connect(_on_notice)
	_aoi.interacted.connect(_on_aoi)
	_shutter.gate_opened.connect(_on_gate_opened)
	DialogueRunner.finished.connect(_on_dialogue_finished)


func _on_notice() -> void:
	if beat == Beat.UNNOTICED:
		beat = Beat.NOTICED
		_pending = Pending.NOTICE
		GameState.open_case(CASE_ID, CASE_TITLE)
		GameState.note_clue(CASE_ID, CLUE_NO_GROUND)
		_visual.hold_inspect(true)
		(
			DialogueRunner
			. start(
				[
					{
						"speaker": "Shiro",
						"text":
						"The rail ends here... and past it there's nothing. No ground at all."
					},
					{
						"speaker": "Shiro",
						"text": "The whole town is floating! This is definitely a case."
					},
				]
			)
		)
	else:
		DialogueRunner.start(
			[{"speaker": "Shiro", "text": "Still no ground. Still really, really high up."}]
		)


func _on_aoi() -> void:
	match beat:
		Beat.UNNOTICED:
			DialogueRunner.start(
				[
					{
						"speaker": "Aoi",
						"text": "Shiro! You've got your case face on. Go look over the south rail!"
					}
				]
			)
		Beat.NOTICED:
			beat = Beat.TALKED
			(
				DialogueRunner
				. start(
					[
						{
							"speaker": "Aoi",
							"text":
							"You saw it too, huh? The grown-ups just shrug. 'It's always been like this.'"
						},
						{
							"speaker": "Aoi",
							"text":
							"Grandpa says the bakery keeps the town steady. It opens at seven sharp — come back then, okay?"
						},
					]
				)
			)
		Beat.TALKED:
			DialogueRunner.start(
				[{"speaker": "Aoi", "text": "The bakery opens at seven. Meet you there!"}]
			)
		Beat.GATE_SEEN:
			beat = Beat.DEDUCED
			_pending = Pending.DEDUCE
			(
				DialogueRunner
				. start(
					[
						{
							"speaker": "Aoi",
							"text":
							"Right on time. Grandpa smiled first, THEN put the bread out. The town feels it."
						},
						{
							"speaker": "Shiro",
							"text":
							"So the ground didn't go missing... the town's been floating all along, and steady mornings like this keep it that way."
						},
						{
							"speaker": "Aoi",
							"text": "Then we note it down! Every case needs a happy ending."
						},
					]
				)
			)
		Beat.REVEALED:
			DialogueRunner.start(
				[
					{
						"speaker": "Aoi",
						"text": "One Star Fragment! Six more and the festival's saved."
					}
				]
			)


func _on_gate_opened() -> void:
	# Clue 2 lands when the player is looking for it: the case is open and
	# the reveal hasn't happened (the gate re-opens daily; later mornings
	# add nothing).
	if beat == Beat.UNNOTICED or beat >= Beat.DEDUCED:
		return
	GameState.note_clue(CASE_ID, CLUE_BAKERY_ON_TIME)
	beat = Beat.GATE_SEEN


func _on_dialogue_finished() -> void:
	match _pending:
		Pending.NOTICE:
			_pending = Pending.NONE
			_visual.hold_inspect(false)
		Pending.DEDUCE:
			_pending = Pending.NONE
			beat = Beat.REVEALED
			GameState.solve_case(CASE_ID)
		Pending.NONE:
			pass

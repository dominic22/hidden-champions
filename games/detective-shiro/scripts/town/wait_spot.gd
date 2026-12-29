class_name WaitSpot
extends Interactable
## A bench "wait" spot: the clock skips to the next slot boundary (the
## plan-gate decision — minimal and predictable). Task 7/8 add the dialogue
## guard at the player's interact poll and the "wait for it…" prompt.
##
## Not exported: benches are placed in the slice scene with an explicit
## position and radius; the clock verb is the whole behavior.


func _ready() -> void:
	super()
	interacted.connect(_on_interacted)


func _on_interacted() -> void:
	GameClock.advance_to_next_slot()

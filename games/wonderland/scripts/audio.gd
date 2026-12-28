extends Node
## Procedural audio — no binary assets (user-approved at plan gate).
## Two tiny 16-bit PCM AudioStreamWAV chimes are built in _ready:
## a bright blip for record pickups, a warmer flourish for wonders.
## Headless runs use the Dummy audio driver and play silently.

var _pickup_player: AudioStreamPlayer
var _wonder_player: AudioStreamPlayer
var _fireball_player: AudioStreamPlayer
var _flame_player: AudioStreamPlayer


func _ready() -> void:
	_pickup_player = AudioStreamPlayer.new()
	_pickup_player.stream = _build_chime(660.0, 0.12, 0.5)
	add_child(_pickup_player)
	_wonder_player = AudioStreamPlayer.new()
	_wonder_player.stream = _build_chime(440.0, 0.35, 0.6)
	add_child(_wonder_player)
	_fireball_player = AudioStreamPlayer.new()
	_fireball_player.stream = _build_whoosh(0.18, 0.5)
	add_child(_fireball_player)
	_flame_player = AudioStreamPlayer.new()
	_flame_player.stream = _build_crackle(0.3, 0.55)
	add_child(_flame_player)


func play_pickup() -> void:
	_pickup_player.play()


func play_wonder() -> void:
	_wonder_player.play()


func play_fireball() -> void:
	_fireball_player.play()


func play_flame() -> void:
	_flame_player.play()


func _build_whoosh(duration: float, volume: float) -> AudioStreamWAV:
	# A noise burst with a rise-fall envelope — the fireball launch.
	var sample_rate := 22050
	var num_samples := int(duration * sample_rate)
	var data := PackedByteArray()
	data.resize(num_samples * 2)
	for i in range(num_samples):
		var t := float(i) / float(num_samples)
		var env := sin(PI * t)
		var noise := randf() * 2.0 - 1.0
		var sample := noise * env * volume
		var int16 := int(clampf(sample, -1.0, 1.0) * 32767.0)
		data.encode_s16(i * 2, int16)
	var wav := AudioStreamWAV.new()
	wav.format = AudioStreamWAV.FORMAT_16_BITS
	wav.mix_rate = sample_rate
	wav.stereo = false
	wav.data = data
	return wav


func _build_crackle(duration: float, volume: float) -> AudioStreamWAV:
	# Sparse random impulses under a decay envelope — burning brambles.
	var sample_rate := 22050
	var num_samples := int(duration * sample_rate)
	var data := PackedByteArray()
	data.resize(num_samples * 2)
	for i in range(num_samples):
		var t := float(i) / float(num_samples)
		var env := 1.0 - t
		var sample := 0.0
		if fmod(float(i), 37.0) < 1.5 and randf() < 0.8:
			sample = (randf() * 2.0 - 1.0) * env * volume
		var int16 := int(clampf(sample, -1.0, 1.0) * 32767.0)
		data.encode_s16(i * 2, int16)
	var wav := AudioStreamWAV.new()
	wav.format = AudioStreamWAV.FORMAT_16_BITS
	wav.mix_rate = sample_rate
	wav.stereo = false
	wav.data = data
	return wav


func _build_chime(base_freq: float, duration: float, volume: float) -> AudioStreamWAV:
	var sample_rate := 22050
	var num_samples := int(duration * sample_rate)
	var data := PackedByteArray()
	data.resize(num_samples * 2)
	for i in range(num_samples):
		var t := float(i) / float(sample_rate)
		var env := 1.0 - float(i) / float(num_samples)
		var sample := sin(TAU * base_freq * t) * env * volume
		sample += sin(TAU * base_freq * 2.0 * t) * env * volume * 0.35
		var int16 := int(clampf(sample, -1.0, 1.0) * 32767.0)
		data.encode_s16(i * 2, int16)
	var wav := AudioStreamWAV.new()
	wav.format = AudioStreamWAV.FORMAT_16_BITS
	wav.mix_rate = sample_rate
	wav.stereo = false
	wav.data = data
	return wav

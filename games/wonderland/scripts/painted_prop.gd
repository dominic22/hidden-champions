extends RefCounted
## Optional painted PNG pickup. A missing file leaves the caller on its
## code-drawn look; the engine consumes the PNG exactly as painted.


static func load_texture(path: String) -> Texture2D:
	if not ResourceLoader.exists(path):
		return null
	return load(path) as Texture2D


static func draw_centered(item: CanvasItem, tex: Texture2D, offset: Vector2 = Vector2.ZERO) -> void:
	var size := tex.get_size()
	item.draw_texture(tex, offset - size * 0.5)


static func draw_bottom_center(item: CanvasItem, tex: Texture2D, bottom_center: Vector2) -> void:
	var size := tex.get_size()
	item.draw_texture(tex, Vector2(bottom_center.x - size.x * 0.5, bottom_center.y - size.y))

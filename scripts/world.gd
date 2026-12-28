extends Node3D

const ACTOR_SCRIPT = preload("res://scripts/actor.gd")
const BOT_COUNT := 11
const MAP_RADIUS := 92.0

var player: SurvivorActor
var bots: Array[SurvivorActor] = []
var loot: Array[Area3D] = []
var zone_radius := 78.0
var zone_start_radius := 78.0
var zone_min_radius := 13.0
var zone_clock := 0.0
var match_over := false
var hud: Label
var status_label: Label
var zone_ring: MeshInstance3D
var rng := RandomNumberGenerator.new()

func _ready() -> void:
	rng.randomize()
	_setup_environment()
	_build_island()
	_build_zone_ring()
	_spawn_player()
	_spawn_bots()
	_spawn_loot()
	_build_hud()
	Input.mouse_mode = Input.MOUSE_MODE_CAPTURED

func _setup_environment() -> void:
	var environment := Environment.new()
	environment.background_mode = Environment.BG_SKY
	var sky := Sky.new()
	var sky_mat := ProceduralSkyMaterial.new()
	sky_mat.sky_top_color = Color(0.16, 0.31, 0.43)
	sky_mat.sky_horizon_color = Color(0.62, 0.72, 0.72)
	sky_mat.ground_bottom_color = Color(0.12, 0.15, 0.13)
	sky_mat.ground_horizon_color = Color(0.48, 0.55, 0.48)
	sky.sky_material = sky_mat
	environment.sky = sky
	environment.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	environment.ambient_light_color = Color(0.62, 0.69, 0.72)
	environment.ambient_light_energy = 0.75
	environment.tonemap_mode = Environment.TONE_MAPPER_FILMIC
	var env_node := WorldEnvironment.new()
	env_node.environment = environment
	add_child(env_node)
	var sun := DirectionalLight3D.new()
	sun.rotation_degrees = Vector3(-48, -32, 0)
	sun.light_energy = 1.25
	sun.shadow_enabled = true
	add_child(sun)

func _mat(color: Color, roughness := 0.9) -> StandardMaterial3D:
	var material := StandardMaterial3D.new()
	material.albedo_color = color
	material.roughness = roughness
	return material

func _build_island() -> void:
	var ground := StaticBody3D.new()
	ground.name = "IslandGround"
	add_child(ground)
	var mesh_node := MeshInstance3D.new()
	var plane := PlaneMesh.new()
	plane.size = Vector2(210, 210)
	mesh_node.mesh = plane
	mesh_node.material_override = _mat(Color(0.22, 0.31, 0.20))
	ground.add_child(mesh_node)
	var collision := CollisionShape3D.new()
	var box := BoxShape3D.new()
	box.size = Vector3(210, 1.0, 210)
	collision.shape = box
	collision.position.y = -0.55
	ground.add_child(collision)
	for i in range(85):
		var p := _random_point(84.0)
		if p.length() < 14.0:
			continue
		if rng.randf() < 0.64:
			_make_tree(p)
		else:
			_make_rock(p)

func _make_tree(pos: Vector3) -> void:
	var tree := StaticBody3D.new()
	tree.position = pos
	add_child(tree)
	var trunk := MeshInstance3D.new()
	var trunk_mesh := CylinderMesh.new()
	trunk_mesh.top_radius = 0.18
	trunk_mesh.bottom_radius = 0.27
	trunk_mesh.height = rng.randf_range(2.6, 4.0)
	trunk.mesh = trunk_mesh
	trunk.position.y = trunk_mesh.height * 0.5
	trunk.material_override = _mat(Color(0.27, 0.18, 0.12))
	tree.add_child(trunk)
	var crown := MeshInstance3D.new()
	var crown_mesh := SphereMesh.new()
	crown_mesh.radius = rng.randf_range(1.25, 1.8)
	crown_mesh.height = crown_mesh.radius * 1.7
	crown.mesh = crown_mesh
	crown.position.y = trunk_mesh.height + 0.55
	crown.material_override = _mat(Color(0.12, rng.randf_range(0.25, 0.38), 0.19))
	tree.add_child(crown)
	var shape := CollisionShape3D.new()
	var col := CylinderShape3D.new()
	col.radius = 0.35
	col.height = trunk_mesh.height
	shape.shape = col
	shape.position.y = trunk_mesh.height * 0.5
	tree.add_child(shape)

func _make_rock(pos: Vector3) -> void:
	var rock := StaticBody3D.new()
	rock.position = pos
	add_child(rock)
	var mesh_node := MeshInstance3D.new()
	var mesh := SphereMesh.new()
	mesh.radius = rng.randf_range(0.7, 1.5)
	mesh.height = mesh.radius * 1.1
	mesh_node.mesh = mesh
	mesh_node.scale = Vector3(rng.randf_range(0.8, 1.4), 0.75, rng.randf_range(0.8, 1.3))
	mesh_node.position.y = mesh.radius * 0.42
	mesh_node.material_override = _mat(Color(0.31, 0.34, 0.32))
	rock.add_child(mesh_node)
	var shape := CollisionShape3D.new()
	var col := SphereShape3D.new()
	col.radius = mesh.radius * 0.85
	shape.shape = col
	shape.position.y = mesh.radius * 0.45
	rock.add_child(shape)

func _random_point(radius: float) -> Vector3:
	var angle := rng.randf_range(0.0, TAU)
	var distance := sqrt(rng.randf()) * radius
	return Vector3(cos(angle) * distance, 0, sin(angle) * distance)

func _build_zone_ring() -> void:
	zone_ring = MeshInstance3D.new()
	var torus := TorusMesh.new()
	torus.inner_radius = zone_radius - 0.22
	torus.outer_radius = zone_radius + 0.22
	torus.rings = 128
	torus.ring_segments = 6
	zone_ring.mesh = torus
	zone_ring.position.y = 0.12
	zone_ring.material_override = _mat(Color(0.18, 0.78, 0.94), 0.35)
	add_child(zone_ring)

func _spawn_player() -> void:
	player = ACTOR_SCRIPT.new()
	player.name = "Player"
	player.configure(true, self)
	player.position = Vector3(0, 0.1, 0)
	add_child(player)

func _spawn_bots() -> void:
	for i in range(BOT_COUNT):
		var bot: SurvivorActor = ACTOR_SCRIPT.new()
		bot.name = "Rival_%02d" % (i + 1)
		bot.configure(false, self, player)
		bot.position = _random_point(68.0) + Vector3.UP * 0.1
		bot.eliminated.connect(_on_actor_eliminated)
		add_child(bot)
		bots.append(bot)

func _spawn_loot() -> void:
	for i in range(22):
		var item := Area3D.new()
		item.name = "Supply"
		item.position = _random_point(75.0) + Vector3.UP * 0.55
		item.set_meta("kind", "ammo" if rng.randf() < 0.55 else "med")
		item.add_to_group("loot")
		var mesh_node := MeshInstance3D.new()
		var sphere := SphereMesh.new()
		sphere.radius = 0.34
		sphere.height = 0.68
		mesh_node.mesh = sphere
		mesh_node.material_override = _mat(Color(0.92, 0.66, 0.18) if item.get_meta("kind") == "ammo" else Color(0.18, 0.78, 0.42), 0.35)
		item.add_child(mesh_node)
		var collision := CollisionShape3D.new()
		var shape := SphereShape3D.new()
		shape.radius = 1.5
		collision.shape = shape
		item.add_child(collision)
		add_child(item)
		loot.append(item)

func try_pickup(actor: SurvivorActor) -> void:
	for item in loot:
		if is_instance_valid(item) and actor.global_position.distance_to(item.global_position) < 2.5:
			if item.get_meta("kind") == "ammo":
				actor.reserve_ammo += 30
			else:
				actor.heal(35.0)
			loot.erase(item)
			item.queue_free()
			return

func _build_hud() -> void:
	var layer := CanvasLayer.new()
	add_child(layer)
	hud = Label.new()
	hud.position = Vector2(24, 18)
	hud.add_theme_font_size_override("font_size", 20)
	hud.add_theme_color_override("font_color", Color(0.92, 0.96, 0.94))
	layer.add_child(hud)
	status_label = Label.new()
	status_label.anchor_left = 0.5
	status_label.anchor_right = 0.5
	status_label.position = Vector2(-220, 28)
	status_label.size = Vector2(440, 48)
	status_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	status_label.add_theme_font_size_override("font_size", 24)
	status_label.add_theme_color_override("font_color", Color(1.0, 0.82, 0.42))
	layer.add_child(status_label)
	var help := Label.new()
	help.text = "WASD MOVE  •  SHIFT SPRINT  •  LMB FIRE  •  RMB AIM  •  R RELOAD  •  E LOOT"
	help.anchor_top = 1.0
	help.anchor_bottom = 1.0
	help.position = Vector2(20, -36)
	help.add_theme_font_size_override("font_size", 13)
	help.add_theme_color_override("font_color", Color(0.85, 0.88, 0.86))
	layer.add_child(help)

func _process(delta: float) -> void:
	if match_over or not is_instance_valid(player):
		return
	zone_clock += delta
	var progress := clampf(zone_clock / 300.0, 0.0, 1.0)
	zone_radius = lerpf(zone_start_radius, zone_min_radius, progress)
	var torus := zone_ring.mesh as TorusMesh
	torus.inner_radius = zone_radius - 0.22
	torus.outer_radius = zone_radius + 0.22
	for actor in get_tree().get_nodes_in_group("survivors"):
		if actor is SurvivorActor and actor.alive and Vector2(actor.global_position.x, actor.global_position.z).length() > zone_radius:
			actor.take_damage(5.0 * delta)
	var alive_count := 1 if player.alive else 0
	for bot in bots:
		if is_instance_valid(bot) and bot.alive:
			alive_count += 1
	if player.alive:
		hud.text = "HP %03d   AMMO %02d / %03d   ALIVE %02d   ZONE %02d m" % [int(player.health), player.ammo, player.reserve_ammo, alive_count, int(zone_radius)]
	if not player.alive:
		_end_match("ELIMINATED  •  TRY AGAIN")
	elif alive_count == 1:
		_end_match("VICTORY  •  LAST SURVIVOR")

func _on_actor_eliminated(_actor) -> void:
	pass

func _end_match(message: String) -> void:
	match_over = true
	status_label.text = message

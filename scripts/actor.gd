extends CharacterBody3D
class_name SurvivorActor

signal eliminated(actor)

@export var is_player := false
@export var max_health := 100.0
@export var move_speed := 6.2
@export var sprint_speed := 9.0
@export var damage := 24.0
@export var fire_interval := 0.22

var health := 100.0
var target: CharacterBody3D
var world
var fire_timer := 0.0
var reload_timer := 0.0
var ammo := 30
var reserve_ammo := 90
var alive := true
var gravity := 22.0
var camera_pivot: Node3D
var camera: Camera3D
var body_mesh: MeshInstance3D
var aim_pitch := -0.12
var bot_clock := 0.0

func configure(player_controlled: bool, game_world, enemy_target: CharacterBody3D = null) -> void:
	is_player = player_controlled
	world = game_world
	target = enemy_target

func _ready() -> void:
	health = max_health
	add_to_group("survivors")
	var collision := CollisionShape3D.new()
	var shape := CapsuleShape3D.new()
	shape.radius = 0.42
	shape.height = 1.8
	collision.shape = shape
	collision.position.y = 0.9
	add_child(collision)
	_build_figure()
	if is_player:
		_build_camera()
		Input.mouse_mode = Input.MOUSE_MODE_CAPTURED

func _build_figure() -> void:
	var suit := StandardMaterial3D.new()
	suit.albedo_color = Color(0.12, 0.24, 0.30) if is_player else Color(0.48, 0.19, 0.13)
	suit.roughness = 0.82
	var dark := StandardMaterial3D.new()
	dark.albedo_color = Color(0.075, 0.09, 0.10)
	var skin := StandardMaterial3D.new()
	skin.albedo_color = Color(0.68, 0.48, 0.34)
	body_mesh = MeshInstance3D.new()
	var torso := CapsuleMesh.new()
	torso.radius = 0.34
	torso.height = 0.92
	body_mesh.mesh = torso
	body_mesh.position.y = 1.12
	body_mesh.material_override = suit
	add_child(body_mesh)
	var head := MeshInstance3D.new()
	var head_shape := SphereMesh.new()
	head_shape.radius = 0.23
	head_shape.height = 0.46
	head.mesh = head_shape
	head.position = Vector3(0, 1.82, 0)
	head.material_override = skin
	add_child(head)
	for side in [-1.0, 1.0]:
		var leg := MeshInstance3D.new()
		var limb := CapsuleMesh.new()
		limb.radius = 0.14
		limb.height = 0.72
		leg.mesh = limb
		leg.position = Vector3(side * 0.19, 0.43, 0)
		leg.material_override = dark
		add_child(leg)
		var arm := MeshInstance3D.new()
		var arm_shape := CapsuleMesh.new()
		arm_shape.radius = 0.115
		arm_shape.height = 0.72
		arm.mesh = arm_shape
		arm.position = Vector3(side * 0.43, 1.13, -0.02)
		arm.rotation.z = side * -0.18
		arm.material_override = suit
		add_child(arm)
	var pack := MeshInstance3D.new()
	var pack_shape := CapsuleMesh.new()
	pack_shape.radius = 0.23
	pack_shape.height = 0.58
	pack.mesh = pack_shape
	pack.position = Vector3(0, 1.18, 0.29)
	pack.material_override = dark
	add_child(pack)
	var rifle := MeshInstance3D.new()
	var rifle_shape := BoxMesh.new()
	rifle_shape.size = Vector3(0.12, 0.13, 0.85)
	rifle.mesh = rifle_shape
	rifle.position = Vector3(0.28, 1.25, -0.48)
	rifle.material_override = dark
	add_child(rifle)

func _build_camera() -> void:
	camera_pivot = Node3D.new()
	camera_pivot.position = Vector3(0, 1.55, 0)
	add_child(camera_pivot)
	camera = Camera3D.new()
	camera.position = Vector3(0.0, 0.35, 4.8)
	camera.current = true
	camera.fov = 72.0
	camera_pivot.add_child(camera)
	camera_pivot.rotation.x = aim_pitch

func _unhandled_input(event: InputEvent) -> void:
	if not is_player or not alive:
		return
	if event is InputEventMouseMotion and Input.mouse_mode == Input.MOUSE_MODE_CAPTURED:
		rotate_y(-event.relative.x * 0.0024)
		aim_pitch = clamp(aim_pitch - event.relative.y * 0.0022, -0.95, 0.65)
		camera_pivot.rotation.x = aim_pitch
	if event is InputEventKey and event.pressed and event.keycode == KEY_ESCAPE:
		Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	if event is InputEventMouseButton and event.pressed and event.button_index == MOUSE_BUTTON_LEFT:
		if Input.mouse_mode != Input.MOUSE_MODE_CAPTURED:
			Input.mouse_mode = Input.MOUSE_MODE_CAPTURED

func _physics_process(delta: float) -> void:
	if not alive:
		return
	fire_timer = maxf(0.0, fire_timer - delta)
	if reload_timer > 0.0:
		reload_timer -= delta
		if reload_timer <= 0.0:
			var needed := 30 - ammo
			var loaded: int = mini(needed, reserve_ammo)
			ammo += loaded
			reserve_ammo -= loaded
	if is_player:
		_player_tick(delta)
	else:
		_bot_tick(delta)
	if not is_on_floor():
		velocity.y -= gravity * delta
	else:
		if is_player and Input.is_key_pressed(KEY_SPACE):
			velocity.y = 7.0
	move_and_slide()

func _player_tick(delta: float) -> void:
	var input_dir := Vector2(
		float(Input.is_key_pressed(KEY_D)) - float(Input.is_key_pressed(KEY_A)),
		float(Input.is_key_pressed(KEY_S)) - float(Input.is_key_pressed(KEY_W))
	).normalized()
	var direction := (transform.basis * Vector3(input_dir.x, 0, input_dir.y)).normalized()
	var speed := sprint_speed if Input.is_key_pressed(KEY_SHIFT) else move_speed
	velocity.x = move_toward(velocity.x, direction.x * speed, 24.0 * delta)
	velocity.z = move_toward(velocity.z, direction.z * speed, 24.0 * delta)
	if Input.is_mouse_button_pressed(MOUSE_BUTTON_RIGHT):
		camera.fov = lerpf(camera.fov, 55.0, delta * 8.0)
	else:
		camera.fov = lerpf(camera.fov, 72.0, delta * 8.0)
	if Input.is_mouse_button_pressed(MOUSE_BUTTON_LEFT):
		shoot()
	if Input.is_key_pressed(KEY_R) and ammo < 30 and reserve_ammo > 0 and reload_timer <= 0.0:
		reload_timer = 1.35
	if Input.is_key_pressed(KEY_E) and world:
		world.try_pickup(self)

func _bot_tick(delta: float) -> void:
	bot_clock += delta
	if not is_instance_valid(target) or not target.alive:
		velocity.x = move_toward(velocity.x, 0.0, 12.0 * delta)
		velocity.z = move_toward(velocity.z, 0.0, 12.0 * delta)
		return
	var offset: Vector3 = target.global_position - global_position
	offset.y = 0
	var distance := offset.length()
	if distance > 0.1:
		look_at(Vector3(target.global_position.x, global_position.y, target.global_position.z), Vector3.UP)
	if distance > 13.0:
		var dir := offset.normalized()
		velocity.x = dir.x * move_speed * 0.72
		velocity.z = dir.z * move_speed * 0.72
	else:
		velocity.x = move_toward(velocity.x, 0.0, 10.0 * delta)
		velocity.z = move_toward(velocity.z, 0.0, 10.0 * delta)
	if distance < 34.0 and bot_clock > randf_range(0.55, 1.15):
		bot_clock = 0.0
		_bot_shoot()

func _bot_shoot() -> void:
	if is_instance_valid(target) and target.alive and global_position.distance_to(target.global_position) < 34.0:
		if randf() < 0.42:
			target.take_damage(8.0)

func shoot() -> void:
	if fire_timer > 0.0 or reload_timer > 0.0:
		return
	if ammo <= 0:
		if reserve_ammo > 0:
			reload_timer = 1.35
		return
	fire_timer = fire_interval
	ammo -= 1
	var origin: Vector3 = camera.global_position
	var direction: Vector3 = -camera.global_transform.basis.z
	var query := PhysicsRayQueryParameters3D.create(origin, origin + direction * 120.0)
	query.exclude = [get_rid()]
	var hit := get_world_3d().direct_space_state.intersect_ray(query)
	if hit and hit.collider and hit.collider != self:
		var victim = hit.collider
		if victim.has_method("take_damage"):
			victim.take_damage(damage)

func take_damage(amount: float) -> void:
	if not alive:
		return
	health -= amount
	if health <= 0.0:
		health = 0.0
		alive = false
		velocity = Vector3.ZERO
		visible = false
		collision_layer = 0
		collision_mask = 0
		eliminated.emit(self)
		if is_player:
			Input.mouse_mode = Input.MOUSE_MODE_VISIBLE

func heal(amount: float) -> void:
	health = minf(max_health, health + amount)

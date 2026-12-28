using UnityEngine;

public class MobileSurvivorController : MonoBehaviour
{
    private CharacterController motor;
    private Transform pivot;
    private Transform cameraTransform;
    private float yaw, pitch = 8f, verticalVelocity;
    private Vector2 moveInput, lookInput;
    private bool fireHeld, jumpQueued;
    private float fireCooldown;

    public void Initialize(CharacterController c, Transform p, Transform cam)
    {
        motor = c; pivot = p; cameraTransform = cam;
        yaw = transform.eulerAngles.y;
    }

    public void SetMove(Vector2 value) => moveInput = Vector2.ClampMagnitude(value, 1f);
    public void AddLook(Vector2 delta) { lookInput += delta; }
    public void SetFire(bool value) { fireHeld = value; }
    public void Jump() { jumpQueued = true; }

    private void Update()
    {
        if (motor == null) return;
        yaw += lookInput.x * .12f;
        pitch = Mathf.Clamp(pitch - lookInput.y * .12f, -25f, 55f);
        lookInput = Vector2.zero;
        transform.rotation = Quaternion.Euler(0, yaw, 0);
        pivot.localRotation = Quaternion.Euler(pitch, 0, 0);

        Vector3 move = transform.right * moveInput.x + transform.forward * moveInput.y;
        if (motor.isGrounded)
        {
            verticalVelocity = -2f;
            if (jumpQueued) verticalVelocity = 6.2f;
        }
        else verticalVelocity -= 18f * Time.deltaTime;
        jumpQueued = false;
        motor.Move((move * 5.2f + Vector3.up * verticalVelocity) * Time.deltaTime);

        fireCooldown -= Time.deltaTime;
        if (fireHeld && fireCooldown <= 0f)
        {
            fireCooldown = .13f;
            if (cameraTransform != null)
            {
                var ray = new Ray(cameraTransform.position, cameraTransform.forward);
                if (Physics.Raycast(ray, out var hit, 180f))
                    Debug.DrawLine(ray.origin, hit.point, Color.red, .2f);
            }
        }
    }
}

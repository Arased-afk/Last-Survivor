using UnityEngine;
using UnityEngine.Rendering;

public class SurvivorBootstrap : MonoBehaviour
{
    [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.AfterSceneLoad)]
    private static void CreateRuntime()
    {
        if (Object.FindObjectOfType<SurvivorBootstrap>() != null) return;
        var root = new GameObject("Last Survivor Runtime");
        root.AddComponent<SurvivorBootstrap>();
    }

    private void Start()
    {
        Application.targetFrameRate = 60;
        Screen.sleepTimeout = SleepTimeout.NeverSleep;
        CreateLighting();
        CreateArena();
        CreatePlayer();
        CreateHud();
    }

    private void CreateLighting()
    {
        RenderSettings.ambientMode = AmbientMode.Trilight;
        RenderSettings.ambientSkyColor = new Color(.48f, .62f, .78f);
        RenderSettings.ambientEquatorColor = new Color(.36f, .42f, .32f);
        RenderSettings.ambientGroundColor = new Color(.15f, .18f, .13f);
        RenderSettings.fog = true;
        RenderSettings.fogColor = new Color(.68f, .75f, .8f);
        RenderSettings.fogMode = FogMode.Exponential;
        RenderSettings.fogDensity = .0015f;
        var sun = new GameObject("Sun").AddComponent<Light>();
        sun.type = LightType.Directional;
        sun.intensity = 1.2f;
        sun.shadows = LightShadows.Soft;
        sun.transform.rotation = Quaternion.Euler(48, -32, 0);
    }

    private void CreateArena()
    {
        var ground = GameObject.CreatePrimitive(PrimitiveType.Plane);
        ground.name = "Island Ground";
        ground.transform.localScale = new Vector3(70, 1, 70);
        ground.GetComponent<Renderer>().material = MakeMaterial(new Color(.24f,.34f,.20f), .0f, .0f);
        for (int i = 0; i < 24; i++)
        {
            float x = Mathf.Sin(i * 2.399f) * (12 + (i % 5) * 3);
            float z = Mathf.Cos(i * 2.399f) * (12 + (i % 5) * 3);
            CreateBuilding(new Vector3(x, 0, z), i);
        }
        for (int i = 0; i < 65; i++)
        {
            float a = i * 2.399f;
            float r = 28 + (i % 7) * 1.2f;
            CreateTree(new Vector3(Mathf.Cos(a)*r,0,Mathf.Sin(a)*r), i);
        }
    }

    private Material MakeMaterial(Color color, float metallic, float smoothness)
    {
        var shader = Shader.Find("Universal Render Pipeline/Lit");
        if (shader == null) shader = Shader.Find("Standard");
        var mat = new Material(shader);
        mat.color = color;
        if (mat.HasProperty("_Metallic")) mat.SetFloat("_Metallic", metallic);
        if (mat.HasProperty("_Smoothness")) mat.SetFloat("_Smoothness", smoothness);
        return mat;
    }

    private void CreateBuilding(Vector3 p, int seed)
    {
        float w = 5 + seed % 3, d = 5 + seed % 4, h = 3.2f + seed % 2;
        var body = GameObject.CreatePrimitive(PrimitiveType.Cube);
        body.name = "Battle Royale Building";
        body.transform.position = p + Vector3.up * h * .5f;
        body.transform.localScale = new Vector3(w,h,d);
        body.GetComponent<Renderer>().material = MakeMaterial(new Color(.55f,.51f,.43f),0,.22f);
        var roof = GameObject.CreatePrimitive(PrimitiveType.Cube);
        roof.transform.position = p + Vector3.up * (h + .18f);
        roof.transform.localScale = new Vector3(w+.35f,.36f,d+.35f);
        roof.GetComponent<Renderer>().material = MakeMaterial(seed%2==0 ? new Color(.22f,.25f,.27f) : new Color(.36f,.19f,.15f),.1f,.3f);
        var door = GameObject.CreatePrimitive(PrimitiveType.Cube);
        door.transform.position = p + new Vector3(0,1.05f,-d*.5f-.025f);
        door.transform.localScale = new Vector3(1.05f,2.1f,.08f);
        door.GetComponent<Renderer>().material = MakeMaterial(new Color(.18f,.14f,.11f),0,.15f);
        for (int side = -1; side <= 1; side += 2)
        {
            var window = GameObject.CreatePrimitive(PrimitiveType.Cube);
            window.transform.position = p + new Vector3(side*w*.28f,2.05f,-d*.5f-.04f);
            window.transform.localScale = new Vector3(.95f,.8f,.07f);
            window.GetComponent<Renderer>().material = MakeMaterial(new Color(.12f,.25f,.31f),.55f,.8f);
        }
    }

    private void CreateTree(Vector3 p, int seed)
    {
        var trunk = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
        trunk.transform.position = p + Vector3.up * 1.25f;
        trunk.transform.localScale = new Vector3(.42f,1.25f,.42f);
        trunk.GetComponent<Renderer>().material = MakeMaterial(new Color(.25f,.17f,.11f),0,.1f);
        var crown = GameObject.CreatePrimitive(PrimitiveType.Sphere);
        crown.transform.position = p + Vector3.up * (3.3f + (seed%3)*.25f);
        crown.transform.localScale = new Vector3(2.8f,2.5f,2.8f);
        crown.GetComponent<Renderer>().material = MakeMaterial(new Color(.12f + (seed%3)*.025f,.29f + (seed%4)*.02f,.12f),0,.18f);
    }

    private void CreatePlayer()
    {
        var player = new GameObject("Player");
        player.transform.position = new Vector3(0,1, -8);
        var controller = player.AddComponent<CharacterController>();
        controller.height = 1.85f;
        controller.radius = .38f;
        controller.center = new Vector3(0,.92f,0);
        var torso = GameObject.CreatePrimitive(PrimitiveType.Capsule);
        torso.name = "Temporary placeholder body";
        torso.transform.SetParent(player.transform);
        torso.transform.localPosition = new Vector3(0,1,0);
        torso.transform.localScale = new Vector3(.72f,.92f,.48f);
        Object.Destroy(torso.GetComponent<Collider>());
        var cameraRoot = new GameObject("Camera Pivot");
        cameraRoot.transform.SetParent(player.transform);
        cameraRoot.transform.localPosition = new Vector3(0,1.55f,0);
        var camera = new GameObject("Main Camera").AddComponent<Camera>();
        camera.tag = "MainCamera";
        camera.transform.SetParent(cameraRoot.transform);
        camera.transform.localPosition = new Vector3(0,.35f,-4.5f);
        camera.transform.localRotation = Quaternion.Euler(8,0,0);
        camera.fieldOfView = 68;
        player.AddComponent<MobileSurvivorController>().Initialize(controller, cameraRoot.transform, camera.transform);
    }

    private void CreateHud()
    {
        var canvasObject = new GameObject("Mobile HUD");
        var canvas = canvasObject.AddComponent<Canvas>();
        canvas.renderMode = RenderMode.ScreenSpaceOverlay;
        canvasObject.AddComponent<UnityEngine.UI.CanvasScaler>().uiScaleMode = UnityEngine.UI.CanvasScaler.ScaleMode.ScaleWithScreenSize;
        canvasObject.AddComponent<UnityEngine.UI.GraphicRaycaster>();
        var hud = canvasObject.AddComponent<MobileHud>();
        hud.Build();
    }
}

using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.SceneManagement;
using System.IO;

[InitializeOnLoad]
public static class BootstrapScene
{
    private const string ScenePath = "Assets/Scenes/Main.unity";

    static BootstrapScene()
    {
        EditorApplication.delayCall += EnsureScene;
    }

    private static void EnsureScene()
    {
        if (EditorApplication.isCompiling || EditorApplication.isPlaying)
            return;

        if (File.Exists(ScenePath))
        {
            SetBuildScene();
            return;
        }

        Directory.CreateDirectory("Assets/Scenes");
        var scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);

        var cameraObject = new GameObject("Main Camera");
        cameraObject.tag = "MainCamera";
        cameraObject.transform.position = new Vector3(0f, 18f, -28f);
        cameraObject.transform.rotation = Quaternion.Euler(24f, 0f, 0f);
        var camera = cameraObject.AddComponent<Camera>();
        camera.fieldOfView = 60f;
        camera.farClipPlane = 1200f;
        cameraObject.AddComponent<AudioListener>();

        var lightObject = new GameObject("Sun");
        lightObject.transform.rotation = Quaternion.Euler(48f, -32f, 0f);
        var light = lightObject.AddComponent<Light>();
        light.type = LightType.Directional;
        light.intensity = 1.15f;
        light.shadows = LightShadows.Soft;

        var terrainData = new TerrainData();
        terrainData.heightmapResolution = 257;
        terrainData.size = new Vector3(700f, 65f, 700f);
        var heights = new float[257, 257];
        for (int z = 0; z < 257; z++)
        {
            for (int x = 0; x < 257; x++)
            {
                float nx = (x - 128f) / 128f;
                float nz = (z - 128f) / 128f;
                float hills = Mathf.PerlinNoise(x * 0.018f, z * 0.018f) * 0.035f;
                float basin = Mathf.Clamp01((nx * nx + nz * nz) * 0.18f);
                heights[z, x] = Mathf.Clamp01(0.10f + hills + basin);
            }
        }
        terrainData.SetHeights(0, 0, heights);
        var terrainObject = Terrain.CreateTerrainGameObject(terrainData);
        terrainObject.name = "Battle Royale Island";
        terrainObject.transform.position = new Vector3(-350f, 0f, -350f);
        var terrain = terrainObject.GetComponent<Terrain>();
        terrain.drawInstanced = true;
        terrain.heightmapPixelError = 5f;

        var spawn = new GameObject("PlayerSpawn");
        spawn.transform.position = new Vector3(0f, 12f, 0f);

        RenderSettings.ambientMode = UnityEngine.Rendering.AmbientMode.Trilight;
        RenderSettings.ambientSkyColor = new Color(0.42f, 0.55f, 0.68f);
        RenderSettings.ambientEquatorColor = new Color(0.32f, 0.38f, 0.31f);
        RenderSettings.ambientGroundColor = new Color(0.16f, 0.19f, 0.13f);
        RenderSettings.fog = true;
        RenderSettings.fogColor = new Color(0.66f, 0.73f, 0.78f);
        RenderSettings.fogMode = FogMode.Exponential;
        RenderSettings.fogDensity = 0.0012f;

        EditorSceneManager.SaveScene(scene, ScenePath);
        SetBuildScene();
        AssetDatabase.SaveAssets();
    }

    private static void SetBuildScene()
    {
        EditorBuildSettings.scenes = new[]
        {
            new EditorBuildSettingsScene(ScenePath, true)
        };
    }
}

using System;
using System.IO;
using Mosslight.B4;
using UnityEditor;
using UnityEditor.Build.Reporting;
using UnityEditor.SceneManagement;
using UnityEngine;

public static class B4BattleBuild
{
    private const string ScenePath = "Assets/Scenes/B4BattleDemo.unity";

    [MenuItem("Mosslight/Open B4 Battle Demo")]
    public static void OpenScene()
    {
        if (!EditorSceneManager.SaveCurrentModifiedScenesIfUserWantsTo()) return;
        EnsureScene();
        EditorSceneManager.OpenScene(ScenePath);
    }

    [MenuItem("Mosslight/Build B4 Windows Demo")]
    public static void MakeWindows() => Build(BuildTarget.StandaloneWindows64);

    public static void MakeWeb() => Build(BuildTarget.WebGL);

    private static void Build(BuildTarget target)
    {
        string[] args = Environment.GetCommandLineArgs();
        bool web = target == BuildTarget.WebGL;
        int option = Array.IndexOf(args, "-b4-output");
        if (option >= 0 && (option + 1 >= args.Length || args[option + 1].StartsWith("-", StringComparison.Ordinal)))
            throw new ArgumentException("Provide a path after -b4-output.");
        string output = option >= 0
            ? Path.GetFullPath(args[option + 1])
            : Path.GetFullPath(Path.Combine(Application.dataPath, "..", "..", "outputs",
                "MosslightExpedition", web ? "Web" : Path.Combine("Windows", "Carrot-Town.exe")));
        int version = Array.IndexOf(args, "-b4-version");
        if (version >= 0 && (version + 1 >= args.Length || args[version + 1].StartsWith("-", StringComparison.Ordinal)))
            throw new ArgumentException("Provide a version after -b4-version.");
        if (web && !BuildPipeline.IsBuildTargetSupported(BuildTargetGroup.WebGL, BuildTarget.WebGL))
            throw new InvalidOperationException("Install Web Build Support for this Unity Editor.");
        Directory.CreateDirectory(Path.GetDirectoryName(output));
        EnsureScene();

        int oldWidth = PlayerSettings.defaultScreenWidth, oldHeight = PlayerSettings.defaultScreenHeight;
        int oldWebWidth = PlayerSettings.defaultWebScreenWidth, oldWebHeight = PlayerSettings.defaultWebScreenHeight;
        var oldMode = PlayerSettings.fullScreenMode;
        string oldName = PlayerSettings.productName;
        string oldVersion = PlayerSettings.bundleVersion;
        string oldTemplate = PlayerSettings.WebGL.template;
        var oldCompression = PlayerSettings.WebGL.compressionFormat;
        bool oldDecompression = PlayerSettings.WebGL.decompressionFallback;
        bool oldHashes = PlayerSettings.WebGL.nameFilesAsHashes, oldDataCaching = PlayerSettings.WebGL.dataCaching;
        try
        {
            PlayerSettings.defaultScreenWidth = 540;
            PlayerSettings.defaultScreenHeight = 960;
            PlayerSettings.fullScreenMode = FullScreenMode.Windowed;
            PlayerSettings.productName = "萝卜镇守卫";
            if (version >= 0) PlayerSettings.bundleVersion = args[version + 1];
            if (web)
            {
                PlayerSettings.defaultWebScreenWidth = 540;
                PlayerSettings.defaultWebScreenHeight = 960;
                PlayerSettings.WebGL.template = "PROJECT:Mosslight";
                PlayerSettings.WebGL.compressionFormat = WebGLCompressionFormat.Gzip;
                PlayerSettings.WebGL.decompressionFallback = true;
                PlayerSettings.WebGL.nameFilesAsHashes = true;
                PlayerSettings.WebGL.dataCaching = false;
            }
            BuildReport report = BuildPipeline.BuildPlayer(new BuildPlayerOptions
            {
                scenes = new[] { ScenePath },
                locationPathName = output,
                target = target,
                options = BuildOptions.None,
            });
            if (report.summary.result != BuildResult.Succeeded)
                throw new InvalidOperationException("B4 build " + report.summary.result);
            Debug.Log($"B4 {target} build succeeded: {output}");
        }
        finally
        {
            PlayerSettings.defaultScreenWidth = oldWidth;
            PlayerSettings.defaultScreenHeight = oldHeight;
            PlayerSettings.fullScreenMode = oldMode;
            PlayerSettings.productName = oldName;
            PlayerSettings.bundleVersion = oldVersion;
            if (web)
            {
                PlayerSettings.defaultWebScreenWidth = oldWebWidth;
                PlayerSettings.defaultWebScreenHeight = oldWebHeight;
                PlayerSettings.WebGL.template = oldTemplate;
                PlayerSettings.WebGL.compressionFormat = oldCompression;
                PlayerSettings.WebGL.decompressionFallback = oldDecompression;
                PlayerSettings.WebGL.nameFilesAsHashes = oldHashes;
                PlayerSettings.WebGL.dataCaching = oldDataCaching;
            }
        }
    }

    private static void EnsureScene()
    {
        if (File.Exists(ScenePath)) return;
        var scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);
        var camera = new GameObject("Portrait Camera").AddComponent<Camera>();
        camera.tag = "MainCamera";
        camera.clearFlags = CameraClearFlags.SolidColor;
        camera.backgroundColor = new Color32(19, 34, 29, 255);
        camera.cullingMask = 0;
        camera.orthographic = true;
        camera.gameObject.AddComponent<AudioListener>();
        new GameObject("B4 Battle Demo").AddComponent<B4BattleView>();
        if (!EditorSceneManager.SaveScene(scene, ScenePath))
            throw new InvalidOperationException("Could not save B4 battle scene.");
    }
}

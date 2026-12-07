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
    public static void MakeWindows()
    {
        string[] args = Environment.GetCommandLineArgs();
        int option = Array.IndexOf(args, "-b4-output");
        if (option >= 0 && (option + 1 >= args.Length || args[option + 1].StartsWith("-", StringComparison.Ordinal)))
            throw new ArgumentException("Provide -b4-output followed by the Windows executable path.");
        string output = option >= 0
            ? Path.GetFullPath(args[option + 1])
            : Path.GetFullPath(Path.Combine(Application.dataPath, "..", "..", "outputs",
                "MosslightExpedition", "Windows", "Carrot-Town.exe"));
        Directory.CreateDirectory(Path.GetDirectoryName(output));
        EnsureScene();

        int oldWidth = PlayerSettings.defaultScreenWidth, oldHeight = PlayerSettings.defaultScreenHeight;
        var oldMode = PlayerSettings.fullScreenMode;
        string oldName = PlayerSettings.productName;
        try
        {
            PlayerSettings.defaultScreenWidth = 540;
            PlayerSettings.defaultScreenHeight = 960;
            PlayerSettings.fullScreenMode = FullScreenMode.Windowed;
            PlayerSettings.productName = "萝卜镇守卫";
            BuildReport report = BuildPipeline.BuildPlayer(new BuildPlayerOptions
            {
                scenes = new[] { ScenePath },
                locationPathName = output,
                target = BuildTarget.StandaloneWindows64,
                options = BuildOptions.None,
            });
            if (report.summary.result != BuildResult.Succeeded)
                throw new InvalidOperationException("B4 build " + report.summary.result);
            Debug.Log("B4 Windows build succeeded: " + output);
        }
        finally
        {
            PlayerSettings.defaultScreenWidth = oldWidth;
            PlayerSettings.defaultScreenHeight = oldHeight;
            PlayerSettings.fullScreenMode = oldMode;
            PlayerSettings.productName = oldName;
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
        new GameObject("B4 Battle Demo").AddComponent<B4BattleView>();
        if (!EditorSceneManager.SaveScene(scene, ScenePath))
            throw new InvalidOperationException("Could not save B4 battle scene.");
    }
}

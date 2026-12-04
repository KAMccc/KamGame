using System;
using System.IO;
using Mosslight;
using UnityEditor;
using UnityEditor.Build;
using UnityEditor.Build.Reporting;
using UnityEditor.SceneManagement;
using UnityEngine;

public static class BattleBuild
{
    private const string ScenePath = "Assets/Scenes/BattleDemo.unity";

    public static void MakeWindows() => Build(ReadOutputPath(), BuildTarget.StandaloneWindows64);

    public static void MakeAndroid() => Build(ReadOutputPath(), BuildTarget.Android);
    public static void MakeWeb() => Build(ReadOutputPath(), BuildTarget.WebGL);

    private static string ReadOutputPath()
    {
        string[] args = Environment.GetCommandLineArgs();
        int argument = Array.IndexOf(args, "-battleOutput");
        if (argument < 0 || argument + 1 >= args.Length)
            throw new ArgumentException("Provide -battleOutput followed by the output file path.");
        return Path.GetFullPath(args[argument + 1]);
    }

    [MenuItem("Mosslight/Build Windows Demo")]
    private static void MakeWindowsFromMenu()
    {
        string target = EditorUtility.SaveFilePanel("Build Windows Demo", "", "MosslightExpedition", "exe");
        if (!string.IsNullOrEmpty(target)) Build(target, BuildTarget.StandaloneWindows64);
    }

    private static void Build(string output, BuildTarget target)
    {
        bool android = target == BuildTarget.Android;
        if (android && !BuildPipeline.IsBuildTargetSupported(BuildTargetGroup.Android, BuildTarget.Android))
            throw new InvalidOperationException("This Unity Editor has no Android Build Support module. Install the matching module with SDK, NDK, and OpenJDK.");
        if (android && !string.Equals(Path.GetExtension(output), ".apk", StringComparison.OrdinalIgnoreCase))
            throw new ArgumentException("Provide an .apk output file.");

        BattleChecks.Verify(Debug.Log);
        if (!File.Exists(ScenePath)) CreateBattleScene();
        EditorBuildSettings.scenes = new[] { new EditorBuildSettingsScene(ScenePath, true) };
        PlayerSettings.companyName = "Mosslight Demo";
        PlayerSettings.productName = "Mosslight Expedition";
        PlayerSettings.bundleVersion = "0.26.0";
        PlayerSettings.defaultScreenWidth = 540;
        PlayerSettings.defaultScreenHeight = 960;
        PlayerSettings.defaultInterfaceOrientation = UIOrientation.Portrait;
        PlayerSettings.fullScreenMode = FullScreenMode.Windowed;
        PlayerSettings.resizableWindow = true;
        PlayerSettings.runInBackground = false;
        if (android)
        {
            PlayerSettings.SetApplicationIdentifier(NamedBuildTarget.Android, "com.mosslight.expedition");
            PlayerSettings.SetScriptingBackend(NamedBuildTarget.Android, ScriptingImplementation.IL2CPP);
            PlayerSettings.Android.targetArchitectures = AndroidArchitecture.ARM64;
            PlayerSettings.Android.bundleVersionCode = 26;
            PlayerSettings.Android.useCustomKeystore = false;
            EditorUserBuildSettings.buildAppBundle = false;
            EditorUserBuildSettings.exportAsGoogleAndroidProject = false;
        }
        else if (target == BuildTarget.WebGL)
        {
            PlayerSettings.WebGL.compressionFormat = WebGLCompressionFormat.Disabled;
            PlayerSettings.WebGL.dataCaching = false;
            PlayerSettings.WebGL.nameFilesAsHashes = true;
            PlayerSettings.WebGL.template = "PROJECT:Mosslight";
        }
        else
        {
            PlayerSettings.SetScriptingBackend(NamedBuildTarget.Standalone, ScriptingImplementation.Mono2x);
        }
        Directory.CreateDirectory(Path.GetDirectoryName(output));
        var options = new BuildPlayerOptions
        {
            scenes = new[] { ScenePath },
            locationPathName = output,
            target = target,
            options = BuildOptions.None,
        };
        BuildReport report = BuildPipeline.BuildPlayer(options);
        if (report.summary.result != BuildResult.Succeeded)
            throw new InvalidOperationException($"{target} build ended with {report.summary.result}");
        Debug.Log($"Mosslight {target} build succeeded at {output}");
    }

    private static void CreateBattleScene()
    {
        Directory.CreateDirectory(Path.GetDirectoryName(ScenePath));
        AssetDatabase.Refresh();
        var scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);
        var camera = new GameObject("Camera").AddComponent<Camera>();
        camera.clearFlags = CameraClearFlags.SolidColor;
        camera.backgroundColor = new Color32(12, 21, 25, 255);
        camera.orthographic = true;
        camera.cullingMask = 0;
        new GameObject("Mosslight Expedition").AddComponent<BattleDemoView>();
        if (!EditorSceneManager.SaveScene(scene, ScenePath))
            throw new InvalidOperationException("Could not save the battle scene.");
    }
}

using System.Linq;
using UnityEditor;
using UnityEngine;

// Batch-mode build helpers so the project can be built headlessly in CI /
// Cloud Agent environments. Invoke with, e.g.:
//   Unity -batchmode -nographics -quit -projectPath . \
//         -buildTarget Linux64 -executeMethod CloudBuild.BuildLinux64
public static class CloudBuild
{
    private const string DefaultScene = "Assets/OutdoorsScene.unity";
    private const string OutputDir = "Build/Linux64";
    private const string OutputName = "night-watch-Ottoman";

    public static void BuildLinux64()
    {
        var scenes = EditorBuildSettings.scenes
            .Where(s => s.enabled)
            .Select(s => s.path)
            .ToArray();

        if (scenes.Length == 0)
        {
            scenes = new[] { DefaultScene };
        }

        var options = new BuildPlayerOptions
        {
            scenes = scenes,
            locationPathName = $"{OutputDir}/{OutputName}.x86_64",
            target = BuildTarget.StandaloneLinux64,
            options = BuildOptions.None,
        };

        var report = BuildPipeline.BuildPlayer(options);
        var summary = report.summary;
        Debug.Log($"[CloudBuild] Result={summary.result} " +
                  $"TotalSize={summary.totalSize} bytes " +
                  $"Errors={summary.totalErrors} Warnings={summary.totalWarnings}");

        if (summary.result != UnityEditor.Build.Reporting.BuildResult.Succeeded)
        {
            EditorApplication.Exit(1);
        }
    }
}

using UnityEditor;
using UnityEngine;

internal sealed class MistwatchTextureImport : AssetPostprocessor
{
    private void OnPreprocessTexture()
    {
        if (assetPath == "Assets/Resources/MenuArt/mistwatch-story.png")
        {
            var illustration = (TextureImporter)assetImporter;
            illustration.npotScale = TextureImporterNPOTScale.None;
            illustration.textureCompression = TextureImporterCompression.CompressedHQ;
            illustration.mipmapEnabled = false;
            illustration.filterMode = FilterMode.Bilinear;
            illustration.wrapMode = TextureWrapMode.Clamp;
            return;
        }
        if (!assetPath.StartsWith("Assets/Resources/BattleArt/", System.StringComparison.Ordinal)) return;
        var texture = (TextureImporter)assetImporter;
        bool tile = assetPath.EndsWith("/sand_tile.png", System.StringComparison.Ordinal);
        bool companion = assetPath.EndsWith("/ally_medic_0.png", System.StringComparison.Ordinal) ||
            assetPath.EndsWith("/enemy_warden_0.png", System.StringComparison.Ordinal);
        texture.textureType = TextureImporterType.Default;
        texture.textureCompression = TextureImporterCompression.Uncompressed;
        texture.npotScale = TextureImporterNPOTScale.None;
        texture.filterMode = tile || companion ? FilterMode.Bilinear : FilterMode.Point;
        texture.wrapMode = tile ? TextureWrapMode.Repeat : TextureWrapMode.Clamp;
        texture.mipmapEnabled = false;
        texture.alphaIsTransparency = !tile;
        if (companion) texture.maxTextureSize = 256;
    }
}

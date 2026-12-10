using UnityEngine;

namespace Mosslight
{
    internal static class GameText
    {
        public static void DrawLabel(Rect rect, string text, GUIStyle style, Color color)
        {
            if (Event.current.type != EventType.Repaint) return;

            // Keep authored text colors independent from the skin's pointer and focus states.
            style.normal.textColor = color;
            style.Draw(rect, text, isHover: false, isActive: false, on: false, hasKeyboardFocus: false);
        }
    }
}

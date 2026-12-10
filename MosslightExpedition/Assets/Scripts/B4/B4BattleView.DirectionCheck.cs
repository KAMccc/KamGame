using System.Collections;
using UnityEngine;

namespace Mosslight.B4
{
    public sealed partial class B4BattleView
    {
        private B4DirectionFixture[,] directionFixtures;
        private string directionTitle;

        private IEnumerator PreviewDirections()
        {
            Application.runInBackground = true;
            yield return new WaitForSecondsRealtime(2);
            foreach (bool skill in new[] { false, true })
            {
                directionFixtures = new B4DirectionFixture[5, 8];
                string action = skill ? "Skills" : "Basic attacks";
                string name = skill ? "skills" : "basic";
                for (int role = 0; role < 5; role++)
                for (int direction = 0; direction < 8; direction++)
                {
                    var fixture = new B4DirectionFixture((Role)role, skill, direction);
                    fixture.AdvanceToRelease();
                    directionFixtures[role, direction] = fixture;
                }
                yield return PreviewStage(action + "  /  Release frame", name + "-release");
                foreach (var fixture in directionFixtures)
                    for (int i = 0; i < 6; i++) fixture.Battle.Step(B4DirectionFixture.Step);
                yield return PreviewStage(action + "  /  100 ms after release", name + "-travel");
                foreach (var fixture in directionFixtures) fixture.AdvanceToImpact();
                yield return PreviewStage(action + "  /  Hit or block", name + "-impact");
            }
            Debug.Log("B4 DIRECTION CAPTURE PASS: 80 attacks rendered at release, travel and impact.");
            Application.Quit(0);
        }

        private IEnumerator PreviewStage(string title, string name)
        {
            directionTitle = title;
            yield return new WaitForSecondsRealtime(.25f);
            Debug.Log("B4 DIRECTION FRAME " + name);
            yield return new WaitForSecondsRealtime(1.2f);
        }

        private void DrawDirectionMatrix()
        {
            const float width = 130, height = 140, labels = 78, headings = 45;
            float scale = Mathf.Min(Screen.width / (labels + width * 8), Screen.height / (headings + height * 5));
            var saved = GUI.matrix;
            var grid = Matrix4x4.Scale(new Vector3(scale, scale, 1));
            GUI.matrix = grid;
            Fill(new Rect(0, 0, labels + width * 8, headings + height * 5), new Color32(42, 60, 50, 255));
            Label(new Rect(0, 0, labels + width * 8, 24), directionTitle, largeText, Cream);
            for (int direction = 0; direction < 8; direction++)
                Label(new Rect(labels + direction * width, 24, width, 18), B4DirectionFixture.Labels[direction], smallText, Cream);
            for (int role = 0; role < 5; role++)
            {
                Label(new Rect(0, headings + height * role, labels, height), HeroNames[role], smallText, Cream);
                for (int direction = 0; direction < 8; direction++)
                    Fill(new Rect(labels + direction * width, headings + role * height, width - 2, height - 2),
                        new Color32(245, 180, 111, 255));
            }
            for (int role = 0; role < 5; role++)
            {
                for (int direction = 0; direction < 8; direction++)
                {
                    var fixture = directionFixtures[role, direction];
                    GUI.matrix = grid * Matrix4x4.Translate(new Vector3(labels + direction * width, headings + role * height, 0));
                    GUI.BeginClip(new Rect(0, 0, width - 2, height - 2));
                    foreach (var cue in fixture.Battle.Cues)
                        if (cue.Kind == CueKind.HealArea) DrawHealGround(cue);
                    if (fixture.Target.Position.Y < fixture.Hero.Position.Y)
                    {
                        DrawUnit(fixture.Target);
                        DrawUnit(fixture.Hero);
                    }
                    else
                    {
                        DrawUnit(fixture.Hero);
                        DrawUnit(fixture.Target);
                    }
                    foreach (var shot in fixture.Battle.Shots) DrawShot(shot);
                    foreach (var cue in fixture.Battle.Cues)
                        if (cue.Kind != CueKind.PackOpened) DrawCue(cue);
                    GUI.EndClip();
                }
            }
            GUI.matrix = saved;
        }
    }
}

using System;
using System.Collections.Generic;
using UnityEngine;
using NVector = System.Numerics.Vector2;

namespace Mosslight.B4
{
    public sealed partial class B4BattleView
    {
        private const float BattleStep = 1f / 60;
        private readonly Dictionary<B4Unit, NVector> previousHeroGround = new();
        private Texture2D[] heroWalks;

        private void LoadHeroArt()
        {
            string[] names = { "fox", "badger", "owl", "rabbit", "sheep",
                "cat-assassin", "hound-knight", "mouse-wizard" };
            heroes = new Texture2D[names.Length];
            heroWalks = new Texture2D[names.Length];
            for (int i = 0; i < names.Length; i++)
            {
                var poses = Asset(names[i]);
                if (poses.width != ActorCellWidth * 4 || poses.height != ActorCellHeight * 3 ||
                    poses.filterMode != FilterMode.Point)
                    throw new InvalidOperationException("Unexpected B4 pose atlas layout: " + poses.name);

                var walk = Asset("HeroWalk/" + names[i]);
                if (walk.width != ActorCellWidth * 3 || walk.height != ActorCellHeight ||
                    walk.filterMode != FilterMode.Point)
                    throw new InvalidOperationException("Unexpected B4 walk atlas layout: " + walk.name);

                heroes[i] = poses;
                heroWalks[i] = walk;
            }
        }

        private static bool IsHeroWalkPose(B4Pose pose) => pose is B4Pose.Idle or B4Pose.WalkNear or B4Pose.WalkFar;

        private void RememberHeroGround()
        {
            previousHeroGround.Clear();
            foreach (var unit in battle.Units)
                if (unit.Allied && unit.Health > 0) previousHeroGround[unit] = unit.Position;
        }

        private Vector2 HeroVisualGround(B4Unit unit, Vector2 current)
        {
            // The ground point is shared by the shadow and the sprite. Poses still advance in whole beats.
            return previousHeroGround.TryGetValue(unit, out var previous)
                ? Vector2.Lerp(ToGui(previous), current, (float)(time / BattleStep))
                : current;
        }

        private void DrawHeroWalk(B4Unit unit, Rect rect)
        {
            // The three atlas cells are near contact, passing, far contact.
            int beat = (int)(unit.MotionTime * 12) % 4;
            int column = beat == 0 ? 0 : beat == 2 ? 2 : 1;
            int facing = unit.Facing;
            GUI.DrawTextureWithTexCoords(rect, heroWalks[(int)unit.Role],
                new Rect((column + (facing < 0 ? 1 : 0)) / 3f, 0, facing / 3f, 1), true);
        }
    }
}
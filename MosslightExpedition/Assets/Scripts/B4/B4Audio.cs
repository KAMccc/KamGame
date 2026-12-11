using System;
using System.Collections.Generic;
using UnityEngine;

namespace Mosslight.B4
{
    internal sealed class B4Audio
    {
        private const string AudioRoot = "B4Audio/";
        private const float BaseMusicLevel = .42f, PressureMusicLevel = .31f;
        private const int VoiceCount = 12;

        private readonly struct Sound
        {
            public readonly AudioClip Clip;
            public readonly float Level, FastGap;
            public readonly bool Important;

            public Sound(string file, float level, float fastGap, bool important)
            {
                Clip = Load("SFX/" + file);
                Level = level;
                FastGap = fastGap;
                Important = important;
            }
        }

        private sealed class Voice
        {
            public readonly AudioSource Source;
            public bool Important, WasPlaying;
            public float Level;
            public double StartedAt;

            public Voice(AudioSource source) => Source = source;
        }

        private readonly Dictionary<B4Sound, Sound> sounds = new Dictionary<B4Sound, Sound>();
        private readonly double[] lastPlayed = new double[Enum.GetValues(typeof(B4Sound)).Length];
        private readonly Voice[] voices = new Voice[VoiceCount];
        private readonly AudioSource music, pressure;
        private bool paused, musicStarted;
        private double scheduledMusicStart, priorityUntil;
        private float pressureBlend, duck;

        public B4Audio(GameObject owner)
        {
            var root = new GameObject("Battle Audio");
            root.transform.SetParent(owner.transform, false);
            music = CreateSource(root, "Music", 24);
            pressure = CreateSource(root, "Pressure Layer", 25);
            music.clip = Load("Music/battle-garden-loop");
            pressure.clip = Load("Music/battle-pressure-loop");
            if (music.clip.samples != pressure.clip.samples || music.clip.frequency != pressure.clip.frequency)
                throw new InvalidOperationException("B4 music layers must have identical lengths and sample rates.");
            music.loop = pressure.loop = true;
            for (int i = 0; i < voices.Length; i++)
                voices[i] = new Voice(CreateSource(root, $"Effect {i + 1}", 110));
            Array.Fill(lastPlayed, double.NegativeInfinity);

            Add(B4Sound.ShieldBash, "01-fox-shield-bash", .73f, .047f, true);
            Add(B4Sound.ShieldBlock, "02-fox-shield-block", .72f, .047f, true);
            Add(B4Sound.SwordSwing, "03-badger-swing", .47f, .18f);
            Add(B4Sound.SwordHit, "04-badger-hit", .56f, .16f);
            Add(B4Sound.BowRelease, "05-rabbit-bow", .55f, .284f);
            Add(B4Sound.ArrowHit, "06-rabbit-hit", .55f, .265f);
            Add(B4Sound.PackBasket, "07-pack-basket", .55f, .10f);
            Add(B4Sound.PackOpen, "08-pack-tear", .66f, .085f);
            Add(B4Sound.PackMerge, "09-pack-merge", .78f, .067f, true);
            Add(B4Sound.StoneLaunch, "10-stone-launch", .46f, .05f);
            Add(B4Sound.StoneHit, "11-stone-hit", .71f, .07f, true);
            Add(B4Sound.EarthquakeHit, "12-earthquake-hit", .75f, .07f, true);
            Add(B4Sound.FireLaunch, "13-fire-launch", .46f, .05f);
            Add(B4Sound.FireHit, "14-fire-hit", .70f, .07f, true);
            Add(B4Sound.WildfireHit, "15-wildfire-hit", .72f, .07f, true);
            Add(B4Sound.WaterLaunch, "16-water-launch", .47f, .05f);
            Add(B4Sound.WaterHit, "17-water-hit", .71f, .07f, true);
            Add(B4Sound.UndertowHit, "18-undertow-hit", .73f, .07f, true);
            Add(B4Sound.WindLaunch, "19-wind-launch", .47f, .05f);
            Add(B4Sound.WindHit, "20-wind-hit", .70f, .07f, true);
            Add(B4Sound.CycloneHit, "21-cyclone-hit", .73f, .07f, true);
            Add(B4Sound.PackPurchase, "22-pack-purchase", .71f, .085f);
            Add(B4Sound.OrbImpact, "15-wildfire-hit", .29f, .265f);
            Add(B4Sound.BeaconImpact, "11-stone-hit", .43f, .15f, true);
        }

        private static AudioClip Load(string path) => Resources.Load<AudioClip>(AudioRoot + path) ??
            throw new InvalidOperationException("Missing B4 audio clip: " + path);

        private static AudioSource CreateSource(GameObject root, string name, int priority)
        {
            var node = new GameObject(name);
            node.transform.SetParent(root.transform, false);
            var source = node.AddComponent<AudioSource>();
            source.playOnAwake = false;
            source.spatialBlend = 0;
            source.priority = priority;
            return source;
        }

        private void Add(B4Sound id, string clip, float level, float fastGap, bool important = false) =>
            sounds.Add(id, new Sound(clip, level, fastGap, important));

        public void Play(B4Sound id, float x, int speed)
        {
            if (paused) return;
            var sound = sounds[id];
            double now = Time.unscaledTimeAsDouble;
            if (now - lastPlayed[(int)id] < (speed == 3 ? sound.FastGap : .025f)) return;
            Voice chosen = null, replaceable = null;
            foreach (var voice in voices)
            {
                if (!voice.Source.isPlaying)
                {
                    chosen = voice;
                    break;
                }
                if (!voice.Important && (replaceable == null || voice.StartedAt < replaceable.StartedAt))
                    replaceable = voice;
            }
            if (chosen == null && sound.Important) chosen = replaceable;
            if (chosen == null) return;

            lastPlayed[(int)id] = now;
            if (sound.Important) priorityUntil = now + .17;
            chosen.StartedAt = now;
            chosen.Level = sound.Level;
            chosen.Important = sound.Important;
            chosen.Source.clip = sound.Clip;
            chosen.Source.panStereo = Mathf.Clamp((x - B4Battle.Beacon.X) / 270f, -.45f, .45f);
            chosen.Source.priority = sound.Important ? 54 : 110;
            chosen.Source.volume = now < priorityUntil && !sound.Important ? sound.Level * .65f : sound.Level;
            chosen.Source.Play();
        }

        public void Update(bool playMusic, bool underPressure, float elapsed)
        {
            if (!playMusic && musicStarted) StopMusic();
            if (paused) return;
            if (playMusic && !musicStarted)
            {
                music.volume = BaseMusicLevel;
                pressure.volume = 0;
                scheduledMusicStart = AudioSettings.dspTime + .10;
                music.PlayScheduled(scheduledMusicStart);
                pressure.PlayScheduled(scheduledMusicStart);
                musicStarted = true;
            }

            pressureBlend = Mathf.MoveTowards(pressureBlend, underPressure ? 1 : 0,
                elapsed * (underPressure ? 1.14f : .48f));
            bool priority = Time.unscaledTimeAsDouble < priorityUntil;
            duck = Mathf.MoveTowards(duck, priority ? 1 : 0, elapsed * (priority ? 16 : 6));
            float musicGain = 1 - .30f * duck;
            music.volume = BaseMusicLevel * musicGain;
            pressure.volume = PressureMusicLevel * pressureBlend * musicGain;
            foreach (var voice in voices)
                if (!voice.Important && voice.Source.isPlaying)
                    voice.Source.volume = voice.Level * (1 - .35f * duck);
        }

        public void SetPaused(bool value)
        {
            if (paused == value) return;
            paused = value;
            if (value)
            {
                if (musicStarted && AudioSettings.dspTime < scheduledMusicStart) StopMusic();
                if (musicStarted)
                {
                    music.Pause();
                    pressure.Pause();
                }
                foreach (var voice in voices)
                {
                    voice.WasPlaying = voice.Source.isPlaying;
                    if (voice.WasPlaying) voice.Source.Pause();
                }
            }
            else
            {
                if (musicStarted)
                {
                    music.UnPause();
                    pressure.UnPause();
                }
                foreach (var voice in voices)
                    if (voice.WasPlaying) voice.Source.UnPause();
            }
        }

        public void ResetBattle()
        {
            StopMusic();
            priorityUntil = 0;
            duck = 0;
            Array.Fill(lastPlayed, double.NegativeInfinity);
            foreach (var voice in voices)
            {
                voice.Source.Stop();
                voice.WasPlaying = false;
            }
        }

        private void StopMusic()
        {
            music.Stop();
            pressure.Stop();
            musicStarted = false;
            pressureBlend = 0;
        }
    }
}

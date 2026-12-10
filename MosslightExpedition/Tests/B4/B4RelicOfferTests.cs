using System;
using System.Collections.Generic;
using System.Linq;
using Mosslight.B4;

internal static class B4RelicOfferTests
{
    public static void Run()
    {
        var starters = new[] { B4Relic.BasketClasp, B4Relic.Gravel, B4Relic.RelayHorn };
        var seen = new HashSet<B4Relic>();
        var counts = B4Relics.All.GroupBy(item => item.Route).Select(group => group.Count()).OrderBy(count => count);
        Check(B4Relics.All.Length == 16 && counts.SequenceEqual(new[] { 5, 5, 6 }),
            "Sixteen relics cover the three build routes.");
        for (int seed = 0; seed < 36; seed++)
        {
            foreach (var starter in starters)
            {
                var run = new B4Preparation(seed);
                BeginVictory(run);
                Check(run.RelicOffers.SequenceEqual(starters), "Stage one always opens the three introductory routes.");
                Check(run.TryClaimRelic(starter) && run.Continue(), "The chosen starter remains in the run.");
                for (int stage = 2; stage <= 4; stage++)
                {
                    BeginVictory(run);
                    var offers = run.RelicOffers;
                    seen.UnionWith(offers);
                    Check(offers.Count == 3 && offers.Distinct().Count() == 3 && !offers.Intersect(run.Relics).Any(),
                        "Later rewards show distinct unowned relics.");
                    if (stage == 2)
                    {
                        var partner = offers[0];
                        bool fits = starter switch
                        {
                            B4Relic.BasketClasp => partner is B4Relic.Handoff or B4Relic.QuickDraw,
                            B4Relic.Gravel => partner == B4Relic.EmberTile,
                            _ => partner is B4Relic.FieldWhistle or B4Relic.VanguardRibbon
                        };
                        Check(fits && !offers.Contains(B4Relic.PackSwap) && !offers.Contains(B4Relic.TideBell),
                            "Stage two guarantees an easy partner and keeps advanced offers later.");
                    }
                    // Rotate branches instead of always taking the matched item.
                    Check(run.TryClaimRelic(offers[(seed + stage) % 3]) && run.Continue(),
                        "Any branch can advance through all four rewards.");
                }
                Check(run.Round == 5 && run.Relics.Count == 4 && run.Begin(), "Four picks reach endless.");
                run.Settle(false);
                Check(run.RelicOffers.Count == 0 && run.Continue() && run.Relics.Count == 4,
                    "The final stage grants no additional relic.");
            }
        }
        Check(seen.Count == B4Relics.All.Length, "All sixteen relics are reachable across generated campaigns.");
        Console.WriteLine("PASS 16-relic catalog and build-aware first-win offers on 108 different campaign routes.");
    }

    private static void BeginVictory(B4Preparation run)
    {
        Check(run.Begin(), "Start the stage.");
        run.Settle(true);
        Check(run.ClaimReward(), "Claim the stage's standard reward.");
    }

    private static void Check(bool passed, string message)
    {
        if (!passed) throw new InvalidOperationException(message);
    }
}

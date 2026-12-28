using TrapHub.Core;
using Xunit;
using static TrapHub.Tests.FakeGame;

namespace TrapHub.Tests;

/// <summary>Catch odds by the game's formula, the order Take All walks in, and the floors it walks between.</summary>
public class OddsAndRouteTests
{
    [Fact]
    public void Without_bait_each_prey_weighs_its_base_rate_against_the_empty_weight()
    {
        var odds = Odds.For(Catalog.Types[Net], baitId: 0, Pantry, Catalog, OddsBonus.None, atNight: false);

        Assert.Equal(0.5, odds.Catch, 3);
        Assert.Equal(0.5, odds.Prey.Single().Chance, 3);
    }

    [Fact]
    public void Bait_and_room_multiply_the_prey_they_favour()
    {
        var seeds = Odds.For(Catalog.Types[Net], Seeds, Pantry, Catalog, OddsBonus.None, atNight: false);
        var seedsInAttic = Odds.For(Catalog.Types[Net], Seeds, Attic, Catalog, OddsBonus.None, atNight: false);

        Assert.Equal(100d / 150d, seeds.Catch, 3);
        Assert.Equal(200d / 250d, seedsInAttic.Catch, 3);
    }

    [Fact]
    public void The_rare_bonus_and_bait_talent_only_raise_what_they_name()
    {
        var plain = Odds.For(Catalog.Types[Cage], Carrot, Pantry, Catalog, OddsBonus.None, atNight: false);
        var bonus = Odds.For(Catalog.Types[Cage], Carrot, Pantry, Catalog, new OddsBonus(0f, 0f, 2f, 1f, 0f, 0f), atNight: false);

        double Fox(OddsResult odds) => odds.Prey.Single(p => p.PreyId == FakeGame.Fox).Chance;
        double Rabbit(OddsResult odds) => odds.Prey.Single(p => p.PreyId == FakeGame.Rabbit).Chance;

        Assert.True(Fox(bonus) > Fox(plain));
        Assert.True(Rabbit(bonus) < Rabbit(plain));
        Assert.Equal(40d / 90d, plain.Catch, 3);
    }

    [Fact]
    public void A_harder_difficulty_lowers_every_prey_weight_but_not_the_empty_weight()
    {
        // Since 1.2 the game multiplies each prey weight by the difficulty's trap catch value (0.5 on the hardest
        // setting) and leaves the empty weight alone (TrapManager.CalculateNormalizedWeights).
        var standard = Odds.For(Catalog.Types[Net], baitId: 0, Pantry, Catalog, OddsBonus.None, atNight: false);
        var hardest = Odds.For(Catalog.Types[Net], baitId: 0, Pantry, Catalog, OddsBonus.None with { CatchMultiplier = 0.5f }, atNight: false);

        Assert.Equal(0.5, standard.Catch, 3);
        Assert.Equal(25d / 75d, hardest.Catch, 3);
        Assert.Equal(50d / 75d, hardest.Nothing, 3);
    }

    [Fact]
    public void The_difficulty_keeps_each_preys_share_of_the_catches()
    {
        var plain = Odds.For(Catalog.Types[Cage], Carrot, Pantry, Catalog, OddsBonus.None, atNight: false);
        var hard = Odds.For(Catalog.Types[Cage], Carrot, Pantry, Catalog, OddsBonus.None with { CatchMultiplier = 0.75f }, atNight: false);

        double Share(OddsResult odds, int preyId) => odds.Prey.Single(p => p.PreyId == preyId).Chance / odds.Catch;

        Assert.Equal(30d / 80d, hard.Catch, 3);
        Assert.Equal(Share(plain, FakeGame.Fox), Share(hard, FakeGame.Fox), 6);
        Assert.Equal(Share(plain, FakeGame.Rabbit), Share(hard, FakeGame.Rabbit), 6);
    }

    [Fact]
    public void The_catch_talent_raises_every_prey_weight_but_not_the_empty_weight()
    {
        // TrapManager.PerformCaptureRoll multiplies each prey weight by 1 plus the AE_TrapCaptureMultiplier ratio and
        // rolls against the empty weight as it is.
        var odds = Odds.For(Catalog.Types[Net], baitId: 0, Pantry, Catalog, OddsBonus.None with { CaptureTalent = 0.3f }, atNight: false);

        Assert.Equal(65d / 115d, odds.Catch, 3);
        Assert.Equal(50d / 115d, odds.Nothing, 3);
    }

    [Fact]
    public void The_night_talent_counts_only_when_the_roll_falls_at_night()
    {
        var bonus = OddsBonus.None with { CaptureTalent = 0.1f, NightTalent = 0.3f };

        var day = Odds.For(Catalog.Types[Net], baitId: 0, Pantry, Catalog, bonus, atNight: false);
        var night = Odds.For(Catalog.Types[Net], baitId: 0, Pantry, Catalog, bonus, atNight: true);

        Assert.Equal(55d / 105d, day.Catch, 3);
        Assert.Equal(70d / 120d, night.Catch, 3);
    }

    [Fact]
    public void The_catch_talent_multiplies_on_top_of_the_bait_talent()
    {
        // Seeds double the bird's weight to 100. The bait talent and the catch talent are two separate multipliers.
        var odds = Odds.For(Catalog.Types[Net], Seeds, Pantry, Catalog, OddsBonus.None with { BaitTalent = 0.3f, CaptureTalent = 0.1f }, atNight: false);

        Assert.Equal(143d / 193d, odds.Catch, 3);
    }

    [Theory]
    [InlineData(0, true)]
    [InlineData(6, true)]
    [InlineData(7, false)]
    [InlineData(18, false)]
    [InlineData(19, true)]
    [InlineData(23, true)]
    public void Night_runs_from_seven_in_the_evening_to_seven_in_the_morning(int hour, bool isNight)
    {
        // PerformCaptureRoll adds the night talent when (uint)(hour - 7) > 11.
        Assert.Equal(isNight, CatchClock.IsNight(hour));
    }

    [Fact]
    public void A_trap_rolls_on_the_first_hour_after_its_interval_has_passed()
    {
        const int day = 86400;
        var start = day + 10 * 3600 + 1800;

        Assert.Equal(11, CatchClock.NextRollHour(start + 60, start, day, holdsPrey: false));
        Assert.Equal(10, CatchClock.NextRollHour(start + 60, start, day - 3600, holdsPrey: false));
    }

    [Fact]
    public void The_hours_to_a_roll_count_the_hour_starts_until_it()
    {
        const int day = 86400;
        var start = day + 10 * 3600 + 1800;

        // From 10:31 to 11:00 the next day.
        Assert.Equal(25, CatchClock.HoursToRoll(start + 60, start, day, holdsPrey: false));
        // Long overdue, so it rolls when the next hour starts.
        Assert.Equal(1, CatchClock.HoursToRoll(start + 5 * day, start, day, holdsPrey: false));
        Assert.Null(CatchClock.HoursToRoll(start + 60, start, day, holdsPrey: true));
        Assert.Null(CatchClock.HoursToRoll(start + 60, 0, day, holdsPrey: false));
    }

    [Fact]
    public void A_start_stamped_just_after_the_hour_rolls_on_that_hour_again()
    {
        // The game stamps a missed roll a moment after the hour turns and checks again a moment after the hour turns,
        // so a 24 hour interval brings the next roll back to the same hour.
        const int day = 86400;
        var start = day + 18 * 3600 + 1;

        Assert.Equal(18, CatchClock.NextRollHour(start + 600, start, day, holdsPrey: false));
    }

    [Fact]
    public void An_overdue_trap_rolls_at_the_next_hour()
    {
        var now = 5 * 3600 + 1200;

        Assert.Equal(6, CatchClock.NextRollHour(now, startSeconds: 60, intervalSeconds: 3600, holdsPrey: false));
    }

    [Fact]
    public void A_trap_holding_prey_counts_its_next_roll_from_now()
    {
        // A trap with prey in it skips its rolls until the prey is taken, and taking it restarts the interval. Trap 1
        // got an extra hour from its old start time, and the new start time takes an hour off: 12 hours becomes 10.
        const int day = 86400;
        var now = 3 * day + 20 * 3600 + 1800;

        Assert.Equal((3600, -3600), (CatchClock.JitterSeconds(1, day + 3600), CatchClock.JitterSeconds(1, now)));
        Assert.Equal(7, CatchClock.NextRollHour(now, startSeconds: day + 3600, intervalSeconds: 12 * 3600, holdsPrey: true, instanceId: 1));
    }

    [Theory]
    [InlineData(1, 0, 0)]
    [InlineData(7, 36000, 3600)]
    [InlineData(12345, 123456, 3600)]
    [InlineData(5, 90000, -3600)]
    public void The_jitter_matches_the_games_pick(long instanceId, int startSeconds, int jitter)
    {
        Assert.Equal(jitter, CatchClock.JitterSeconds(instanceId, startSeconds));
    }

    [Fact]
    public void A_trap_with_no_start_time_uses_the_current_hour()
    {
        Assert.Equal(13, CatchClock.NextRollHour(2 * 86400 + 13 * 3600 + 5, startSeconds: 0, 86400, holdsPrey: false));
    }

    [Fact]
    public void Take_all_walks_the_players_floor_first_nearest_trap_to_nearest()
    {
        var traps = new[] { T(1, prey: Rabbit, floor: 2, x: 1f), T(2, prey: Rabbit, floor: 1, x: 9f), T(3, prey: Rabbit, floor: 1, x: 2f), T(4, prey: Rabbit, floor: -1) };

        var route = TakeAllRoute.Plan(traps, playerFloor: 1, new Spot(0f, 0f, 0f), Floors.Steps, onlyFloor: null);

        Assert.Equal(new[] { 3L, 2L }, route.Take(2).Select(t => t.Id));
        Assert.Equal(new long[] { 1, 4 }, route.Skip(2).Select(t => t.Id).OrderBy(id => id));
    }

    [Theory]
    [InlineData(1, 2, 1)]
    [InlineData(-1, 1, 1)]
    [InlineData(-1, 2, 2)]
    [InlineData(2, 2, 0)]
    public void The_basement_is_one_floor_change_below_the_ground_floor(int from, int to, int steps)
    {
        Assert.Equal(steps, Floors.Steps(from, to));
    }

    [Fact]
    public void Floors_sort_bottom_up_from_the_games_map_ids()
    {
        Assert.Equal(new[] { -1, 1, 2 }, new[] { Floors.UpstairsMap, Floors.GroundMap, Floors.BasementMap }.Select(Floors.Level).OrderBy(l => l));
        Assert.Equal(Floors.BasementMap, Floors.MapId(Floors.Level(Floors.BasementMap)));
    }
}

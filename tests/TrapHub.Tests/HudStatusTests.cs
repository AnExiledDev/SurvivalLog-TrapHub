using TrapHub.Core;
using Xunit;

namespace TrapHub.Tests;

/// <summary>The number the game's trap HUD gives each trap, read as the state Trap Hub shows.</summary>
public class HudStatusTests
{
    [Theory]
    [InlineData(0, TrapState.Armed)]
    [InlineData(1, TrapState.Prey)]
    [InlineData(2, TrapState.NoBait)]
    [InlineData(3, TrapState.Halted)]
    public void Each_hud_number_reads_as_its_state(int status, TrapState expected)
    {
        Assert.Equal(expected, TrapStates.FromHud(status));
    }

    [Fact]
    public void A_catch_a_pet_is_on_its_way_to_collect_still_shows_as_prey()
    {
        // The game says 4 when a pet has claimed the catch. The prey is still in the trap until the pet takes it.
        Assert.Equal(TrapState.Prey, TrapStates.FromHud(4));
    }

    [Fact]
    public void An_unknown_number_reads_as_armed()
    {
        Assert.Equal(TrapState.Armed, TrapStates.FromHud(99));
    }
}

using System;

namespace TrapHub.Core;

/// <summary>
/// When a trap next rolls for a catch. The game checks every trap as each hour starts (TrapManager.OnHourUpdate) and
/// rolls once the trap's catch interval has passed since its start time, which it stamps at placing, after a missed
/// roll and when prey is taken. The night trapping talent counts when that hour is before 7:00 or from 19:00 on
/// (TrapManager.PerformCaptureRoll).
/// </summary>
public static class CatchClock
{
    private const int HourSeconds = 3600;

    // The game stamps a missed roll a moment after the hour starts and checks again a moment after a later hour starts.
    // A due time this close past an hour usually still rolls on that hour.
    private const int Slack = 60;

    /// <summary>
    /// The hour the game adds to or takes off a trap's catch interval: -3600, 0 or 3600, picked from the trap's id and
    /// its start time (TrapManager.GetCaptureJitterSeconds).
    /// </summary>
    public static int JitterSeconds(long instanceId, int startSeconds)
    {
        unchecked
        {
            var x = (ulong)(uint)startSeconds ^ (0x9E3779B97F4A7C15UL * (ulong)instanceId);
            var z = (x ^ (x >> 30)) * 0xBF58476D1CE4E5B9UL;

            z = (z ^ (z >> 27)) * 0x94D049BB133111EBUL;
            z ^= z >> 31;

            return HourSeconds * (int)(z % 3) - HourSeconds;
        }
    }

    public static int HourOf(int totalSeconds) => totalSeconds / HourSeconds % 24;

    public static bool IsNight(int hour) => hour < 7 || hour > 18;

    /// <summary>
    /// The hour of the day of a trap's next roll. A trap holding prey skips its rolls until the prey is taken, so its
    /// next roll is counted as if it were taken now. A trap the game has no start time for never rolls, so it gets the
    /// current hour. Sleeping or skipping time can still move a roll: the game then checks traps at the hour it lands on.
    /// </summary>
    /// <param name="intervalSeconds">The game's interval for the trap's current start time, jitter included.</param>
    /// <param name="instanceId">The trap's id, which the jitter is picked from. Needed only for a trap holding prey.</param>
    public static int NextRollHour(int nowSeconds, int startSeconds, double intervalSeconds, bool holdsPrey, long instanceId = 0)
    {
        if (holdsPrey)
        {
            // Taking the prey stamps a new start time, and the jitter is picked again from it.
            var baseSeconds = intervalSeconds - JitterSeconds(instanceId, startSeconds);

            intervalSeconds = Math.Max(HourSeconds, baseSeconds + JitterSeconds(instanceId, nowSeconds));
            startSeconds = nowSeconds;
        }
        else if (startSeconds <= 0) return HourOf(nowSeconds);

        return (int)(RollHour(nowSeconds, startSeconds, intervalSeconds) % 24);
    }

    /// <summary>
    /// How many hour starts away the trap's next roll is, 1 for the next one. Null when it will not roll as it stands:
    /// it has no start time, or it holds prey.
    /// </summary>
    public static int? HoursToRoll(int nowSeconds, int startSeconds, double intervalSeconds, bool holdsPrey) =>
        holdsPrey || startSeconds <= 0 ? null : (int)(RollHour(nowSeconds, startSeconds, intervalSeconds) - nowSeconds / HourSeconds);

    // The hour of the roll, counted from the start of the game's clock.
    private static long RollHour(int nowSeconds, int startSeconds, double intervalSeconds)
    {
        var due = (long)Math.Ceiling((startSeconds + intervalSeconds - Slack) / HourSeconds);

        return Math.Max(due, (long)nowSeconds / HourSeconds + 1);
    }
}

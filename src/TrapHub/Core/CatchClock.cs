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

    public static int HourOf(int totalSeconds) => totalSeconds / HourSeconds % 24;

    public static bool IsNight(int hour) => hour < 7 || hour > 18;

    /// <summary>
    /// The hour of the day of a trap's next roll. A trap holding prey skips its rolls until the prey is taken, so its
    /// next roll is counted as if it were taken now. A trap the game has no start time for never rolls, so it gets the
    /// current hour. Sleeping or skipping time can still move a roll: the game then checks traps at the hour it lands on.
    /// </summary>
    public static int NextRollHour(int nowSeconds, int startSeconds, double intervalSeconds, bool holdsPrey)
    {
        if (holdsPrey) startSeconds = nowSeconds;
        else if (startSeconds <= 0) return HourOf(nowSeconds);

        var due = (long)Math.Ceiling((startSeconds + intervalSeconds - Slack) / HourSeconds);
        var next = (long)nowSeconds / HourSeconds + 1;

        return (int)(Math.Max(due, next) % 24);
    }
}

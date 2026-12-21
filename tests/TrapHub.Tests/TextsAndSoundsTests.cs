using System.Reflection;
using System.Text.RegularExpressions;
using ExiledToolkit.Kit;
using TrapHub.Core;
using Xunit;

namespace TrapHub.Tests;

/// <summary>Every word on screen exists in English and Chinese, page.js knows every word the plugin sends, and the catch sounds settings.</summary>
public class TextsAndSoundsTests
{
    private static IEnumerable<Phrase> AllPhrases()
    {
        foreach (var field in typeof(Texts).GetFields(BindingFlags.Public | BindingFlags.Static))
        {
            switch (field.GetValue(null))
            {
                case Phrase phrase:
                    yield return phrase;
                    break;
                case Counted counted:
                    yield return counted.One;
                    yield return counted.Many;
                    break;
            }
        }

        foreach (var (_, phrase) in Texts.Page) yield return phrase;

        foreach (var (_, counted) in Texts.PageCounts)
        {
            yield return counted.One;
            yield return counted.Many;
        }
    }

    /// <summary>Every line page.js reads by name: each count's one form goes as "name.one" and its many form as "name".</summary>
    private static Dictionary<string, string> PageEnglish()
    {
        var english = Texts.Page.ToDictionary(w => w.Key, w => w.Phrase.En);

        foreach (var (key, counted) in Texts.PageCounts)
        {
            english.Add(key + ".one", counted.One.En);
            english.Add(key, counted.Many.En);
        }

        return english;
    }

    private static string PageScriptText()
    {
        using var stream = typeof(TextsAndSoundsTests).Assembly.GetManifestResourceStream("TrapHub.page.js")!;
        using var reader = new StreamReader(stream);

        return reader.ReadToEnd();
    }

    [Fact]
    public void Every_text_has_plain_english_and_a_chinese_translation()
    {
        foreach (var phrase in AllPhrases())
        {
            Assert.False(string.IsNullOrWhiteSpace(phrase.En));
            Assert.True(phrase.En.All(ch => ch is >= ' ' and <= '~'), phrase.En);
            var hasWords = Regex.Replace(phrase.En, @"\{\d\}", "").Any(char.IsLetter);

            Assert.True(!hasWords || phrase.Zh.Any(ch => ch is >= '一' and <= '鿿'), phrase.Zh);
        }
    }

    [Fact]
    public void Both_languages_fill_in_the_same_blanks()
    {
        // The English for one writes "1" out, while the Chinese uses the same {0} for every count.
        var ones = typeof(Texts).GetFields(BindingFlags.Public | BindingFlags.Static)
            .Select(field => field.GetValue(null)).OfType<Counted>().Select(counted => counted.One).ToHashSet();

        foreach (var phrase in AllPhrases())
        {
            if (!ones.Contains(phrase)) Assert.True(phrase.En.Contains("{0}") == phrase.Zh.Contains("{0}"), phrase.En);
            Assert.True(phrase.En.Contains("{1}") == phrase.Zh.Contains("{1}"), phrase.En);
        }
    }

    [Fact]
    public void In_chinese_the_sentences_of_a_message_run_together_with_no_space()
    {
        Assert.Equal("已为 2 个陷阱布饵。1 个陷阱没有可用的允许诱饵。游戏不允许 Trap Hub 处理 1 个陷阱。", TrapMessages.Describe(new TrapOutcome.Baited(2, 1, 1), isChinese: true));
        Assert.Equal("正在从 3 个陷阱拾取猎物（1 个楼层）。游戏不允许 Trap Hub 处理 1 个陷阱。", TrapMessages.Describe(new TrapOutcome.Taking(3, 1, 1), isChinese: true));
    }

    [Fact]
    public void Counts_of_one_read_as_one_never_as_s_in_brackets()
    {
        Assert.Equal("Collecting from 1 trap.", TrapMessages.Describe(new TrapOutcome.Taking(1, 1, 0), isChinese: false));
        Assert.Equal("正在从 1 个陷阱拾取猎物。", TrapMessages.Describe(new TrapOutcome.Taking(1, 1, 0), isChinese: true));
        Assert.Equal("Collecting from 3 traps on 1 floor.", TrapMessages.Describe(new TrapOutcome.Taking(3, 1, 0), isChinese: false));
        Assert.Equal("Collecting from 3 traps on 2 floors.", TrapMessages.Describe(new TrapOutcome.Taking(3, 2, 0), isChinese: false));
        Assert.Equal("Baited 2 traps. 1 trap had no allowed bait left. The game would not let Trap Hub handle 1 trap.", TrapMessages.Describe(new TrapOutcome.Baited(2, 1, 1), isChinese: false));
        Assert.Equal("1 trap now uses Meat.", Texts.AssignedOwn.Say(false, 1, "Meat"));
        Assert.Equal("4 traps now use their type's default.", Texts.AssignedDefault.Say(false, 4));
        Assert.DoesNotContain(AllPhrases(), phrase => phrase.En.Contains("(s)"));
    }

    [Fact]
    public void Page_js_falls_back_to_exactly_the_english_words_the_plugin_sends()
    {
        var script = PageScriptText();
        var block = Regex.Match(script, @"var ENGLISH = \{(.*?)\n  \};", RegexOptions.Singleline).Groups[1].Value;
        var english = Regex.Matches(block, @"'?([A-Za-z.]+)'?: '((?:[^'\\]|\\.)*)'").ToDictionary(m => m.Groups[1].Value, m => m.Groups[2].Value.Replace("\\'", "'"));
        var sent = PageEnglish();

        Assert.Equal(sent.Keys.OrderBy(k => k), english.Keys.OrderBy(k => k));

        foreach (var (key, en) in sent) Assert.True(en == english[key], $"{key}: \"{en}\" vs \"{english[key]}\"");
    }

    [Fact]
    public void Page_keys_are_not_listed_twice()
    {
        var keys = Texts.Page.Select(w => w.Key).Concat(Texts.PageCounts.Select(c => c.Key)).ToList();

        Assert.Equal(keys.Count, keys.Distinct().Count());
    }

    [Theory]
    [InlineData("event:/UI/xianjing_bushoulong", SoundMode.Muted)]
    [InlineData("event:/UI/xianjing_buniaolong", SoundMode.Once)]
    [InlineData("event:/UI/xianjing_Metalbushujia", SoundMode.Normal)]
    [InlineData("event:/UI/click", SoundMode.Normal)]
    [InlineData(null, SoundMode.Normal)]
    public void Each_catch_sound_follows_its_groups_setting_and_no_other_sound_is_touched(string? path, SoundMode expected)
    {
        var modes = new Dictionary<SoundGroup, SoundMode> { [SoundGroup.LiveCaptureCage] = SoundMode.Muted, [SoundGroup.SimpleBirdNet] = SoundMode.Once, [SoundGroup.OtherTraps] = SoundMode.Normal };

        Assert.Equal(expected, Sounds.ModeOf(path, modes));
    }

    [Theory]
    [InlineData("Muted", SoundMode.Muted)]
    [InlineData(" once ", SoundMode.Once)]
    [InlineData("loud", SoundMode.Normal)]
    [InlineData(null, SoundMode.Normal)]
    public void A_bad_sound_setting_never_silences_a_trap(string? text, SoundMode expected)
    {
        Assert.Equal(expected, Sounds.ParseMode(text));
    }

    [Fact]
    public void Bait_kinds_are_read_off_the_games_effect_line()
    {
        Assert.Equal(BaitKind.Universal, BaitKinds.FromEffect(" 广谱诱饵 \u00b7 吸引多种猎物"));
        Assert.Equal(BaitKind.Specialized, BaitKinds.FromEffect("专精诱饵"));
        Assert.Equal(BaitKind.Other, BaitKinds.FromEffect(null));
    }
}

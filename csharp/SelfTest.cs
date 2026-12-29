namespace SelfTest;

// These use cases/selftest-*.json to check the runner itself.

public class Counter(int start)
{
    int n = start;
    public void Add(int x) => n += x;
    public int Get() => n;
    public double Half() => n / 2.0;
}

public class Tests
{
    [Theory, InlineData("full"), InlineData("gaps"), InlineData("empty")]
    public void Tree(string name) => Lc.Run("selftest-tree", name, (TreeNode root) => root);

    [Fact]
    public void InPlaceChars() => Lc.Run("selftest-inplace", "chars", (char[] s) => { s[0] = 'x'; });

    [Theory, InlineData("list"), InlineData("empty list")]
    public void Lists(string name) => Lc.Run("selftest-lists", name, (ListNode[] lists) => lists[1]);

    [Fact]
    public void UnorderedFloats()
    {
        Lc.Run("selftest-floats", "within tolerance", (double[] v) => v);
        Lc.Run("selftest-float-rows", "within tolerance", (double[][] v) => v);
    }

    [Fact]
    public void Design() => Lc.RunDesign<Counter>("selftest-design", "counter");

    [Fact]
    public void DuplicateNamesRunEveryCase()
    {
        var seen = new List<int>();
        foreach (string name in Lc.Cases("selftest-duplicate-names"))
            Lc.Run("selftest-duplicate-names", name, (int x) => { seen.Add(x); return x; });
        Assert.Equal([1, 2, 3], seen);
    }

    [Fact]
    public void Compare()
    {
        List<object> a = [new List<object> { 1L, 2L }, new List<object> { 3L }];
        List<object> b = [new List<object> { 3L }, new List<object> { 2L, 1L }];
        Assert.False(Lc.Matches(a, b, "exact"));
        Assert.False(Lc.Matches(a, b, "unordered"));
        Assert.True(Lc.Matches(a, b, "unordered-deep"));

        List<object> x = [new List<object> { 1.0, 2.0 }, new List<object> { 1.0, 2.0 }, new List<object> { 3.0, 4.0 }];
        List<object> y = [new List<object> { 1.0, 2.0 }, new List<object> { 3.0, 4.0 }, new List<object> { 3.0, 4.0 }];
        Assert.False(Lc.Matches(x, y, "unordered"));
        Assert.False(Lc.Matches(x, y, "unordered-deep"));
    }
}

// Runs solutions against the shared case files in /cases.
using System.Collections;
using System.Reflection;
using System.Runtime.ExceptionServices;
using System.Text.Json;

public class ListNode
{
    public int val;
    public ListNode next;
    public ListNode(int val = 0, ListNode next = null) { this.val = val; this.next = next; }
}

public class TreeNode
{
    public int val;
    public TreeNode left;
    public TreeNode right;
    public TreeNode(int val = 0, TreeNode left = null, TreeNode right = null)
    {
        this.val = val;
        this.left = left;
        this.right = right;
    }
}

public static class Lc
{
    // Stops encoding when a buggy solution returns a cyclic list or tree.
    const int MaxNodes = 200_000;

    /// <summary>Case names, so that every case is its own entry in the Test Explorer.</summary>
    public static TheoryData<string> Cases(string id)
    {
        var names = new TheoryData<string>();
        foreach (var name in NamedCases(Load(id)).Keys) names.Add(name);
        return names;
    }

    // Cases by name, in file order. A repeated name gets " #2", " #3", ... so that every case runs.
    static OrderedDictionary<string, JsonElement> NamedCases(JsonElement file)
    {
        var cases = file.GetProperty("cases").EnumerateArray().ToArray();
        var taken = cases.Select(c => c.GetProperty("name").GetString()).ToHashSet();
        var named = new OrderedDictionary<string, JsonElement>();
        foreach (var c in cases)
        {
            var name = c.GetProperty("name").GetString();
            var unique = name;
            for (int n = 2; named.ContainsKey(unique) || (unique != name && taken.Contains(unique)); n++)
                unique = $"{name} #{n}";
            named.Add(unique, c);
        }
        return named;
    }

    /// <summary>Runs one case. If the method returns nothing, its first argument is checked instead.</summary>
    public static void Run(string id, string name, Delegate solution)
    {
        var (c, compare) = Find(id, name);
        var input = c.GetProperty("input");
        var args = DecodeArgs(input, solution.Method.GetParameters());
        var result = Unwrap(() => solution.DynamicInvoke(args));

        bool inPlace = solution.Method.ReturnType == typeof(void);
        var type = inPlace ? solution.Method.GetParameters()[0].ParameterType : solution.Method.ReturnType;
        var got = Encode(inPlace ? args[0] : result, type);
        if (!c.TryGetProperty("expected", out var expected))
            Assert.Fail(Pending(id, input.EnumerateArray().Select(x => x.GetRawText()), got));
        var want = Encode(Decode(expected, type), type);
        if (!Matches(got, want, compare))
            Assert.Fail($"\ninput: {Show(input)}\n  got: {Show(got)}\n want: {Show(want)}");
    }

    /// <summary>Replays one operation sequence against a new T.</summary>
    public static void RunDesign<T>(string id, string name)
    {
        var (c, compare) = Find(id, name);
        var ops = c.GetProperty("ops").EnumerateArray().Select(x => x.GetString()).ToArray();
        var args = c.GetProperty("args").EnumerateArray().ToArray();
        bool hasExpected = c.TryGetProperty("expected", out var expected);
        if (ops.Length == 0 || args.Length != ops.Length || (hasExpected && expected.GetArrayLength() != ops.Length))
            Assert.Fail("ops, args and expected must have the same non-zero length");

        var ctor = typeof(T).GetConstructors().Single(x => x.GetParameters().Length == args[0].GetArrayLength());
        var obj = Unwrap(() => ctor.Invoke(DecodeArgs(args[0], ctor.GetParameters())));
        var results = new List<object> { null };
        for (int i = 1; i < ops.Length; i++)
        {
            var method = typeof(T).GetMethods().SingleOrDefault(m =>
                m.Name.Equals(ops[i], StringComparison.OrdinalIgnoreCase) &&
                m.GetParameters().Length == args[i].GetArrayLength());
            if (method == null) Assert.Fail($"step {i}: no method for {ops[i]}{Show(args[i])}");

            var result = Unwrap(() => method.Invoke(obj, DecodeArgs(args[i], method.GetParameters())));
            if (method.ReturnType == typeof(void))
            {
                results.Add(null);
                continue;
            }
            var got = Encode(result, method.ReturnType);
            results.Add(got);
            if (!hasExpected) continue;
            var want = Encode(Decode(expected[i], method.ReturnType), method.ReturnType);
            if (!Matches(got, want, compare))
                Assert.Fail($"\nstep {i}: {ops[i]}{Show(args[i])}\n  got: {Show(got)}\n want: {Show(want)}");
        }
        if (!hasExpected)
            Assert.Fail(Pending(id, [c.GetProperty("ops").GetRawText(), c.GetProperty("args").GetRawText()], results));
    }

    static JsonElement Load(string id)
    {
        for (var dir = new DirectoryInfo(AppContext.BaseDirectory); dir != null; dir = dir.Parent)
        {
            var path = Path.Combine(dir.FullName, "cases", id + ".json");
            if (File.Exists(path)) return JsonDocument.Parse(File.ReadAllText(path)).RootElement;
        }
        throw new FileNotFoundException($"cases/{id}.json not found");
    }

    static (JsonElement Case, string Compare) Find(string id, string name)
    {
        var file = Load(id);
        var compare = file.TryGetProperty("compare", out var x) ? x.GetString() : "exact";
        if (compare is not ("exact" or "unordered" or "unordered-deep"))
            throw new InvalidDataException($"unknown compare: {compare}");
        return (NamedCases(file)[name], compare);
    }

    // Rethrows the solution's own exception with its original stack trace.
    static object Unwrap(Func<object> call)
    {
        try
        {
            return call();
        }
        catch (TargetInvocationException e)
        {
            ExceptionDispatchInfo.Capture(e.InnerException).Throw();
            throw;
        }
    }

    static object[] DecodeArgs(JsonElement input, ParameterInfo[] parameters)
    {
        if (input.GetArrayLength() != parameters.Length)
            Assert.Fail($"case has {input.GetArrayLength()} arguments, method takes {parameters.Length}");
        return parameters.Select((p, i) => Decode(input[i], p.ParameterType)).ToArray();
    }

    // Element type of T[], List<T> and IList<T>; null for everything else.
    static Type ElementType(Type type)
    {
        if (type.IsArray) return type.GetElementType();
        if (type.IsGenericType && type.IsAssignableFrom(typeof(List<>).MakeGenericType(type.GenericTypeArguments[0])))
            return type.GenericTypeArguments[0];
        return null;
    }

    static object Decode(JsonElement e, Type type)
    {
        if (type == typeof(ListNode))
        {
            var dummy = new ListNode();
            var tail = dummy;
            foreach (var x in e.EnumerateArray()) tail = tail.next = new ListNode(x.GetInt32());
            return dummy.next;
        }
        if (type == typeof(TreeNode)) return BuildTree(e.EnumerateArray().ToArray());
        if (ElementType(type) is { } element)
        {
            var items = (IList)Activator.CreateInstance(typeof(List<>).MakeGenericType(element));
            foreach (var x in e.EnumerateArray()) items.Add(Decode(x, element));
            if (!type.IsArray) return items;
            var array = Array.CreateInstance(element, items.Count);
            items.CopyTo(array, 0);
            return array;
        }
        if (type == typeof(char)) return e.GetString().Single();
        return e.Deserialize(type);
    }

    static TreeNode BuildTree(JsonElement[] items)
    {
        TreeNode Node(int i) =>
            i < items.Length && items[i].ValueKind != JsonValueKind.Null ? new TreeNode(items[i].GetInt32()) : null;

        var root = items.Length > 0 ? Node(0) : null;
        var parents = new Queue<TreeNode>();
        if (root != null) parents.Enqueue(root);
        for (int i = 1; i < items.Length; i += 2)
        {
            if (parents.Count == 0) throw new InvalidDataException("tree has values below a missing parent");
            var parent = parents.Dequeue();
            if ((parent.left = Node(i)) != null) parents.Enqueue(parent.left);
            if ((parent.right = Node(i + 1)) != null) parents.Enqueue(parent.right);
        }
        return root;
    }

    // Turns any supported value into long, double, string, bool, null and List<object>.
    static object Encode(object v, Type type)
    {
        if (type == typeof(ListNode))
        {
            var list = new List<object>();
            for (var n = (ListNode)v; n != null && list.Count < MaxNodes; n = n.next) list.Add((long)n.val);
            return list;
        }
        if (type == typeof(TreeNode))
        {
            var list = new List<object>();
            var todo = new Queue<TreeNode>([(TreeNode)v]);
            while (list.Count < MaxNodes && todo.TryDequeue(out var n))
            {
                list.Add(n == null ? null : (long)n.val);
                if (n == null) continue;
                todo.Enqueue(n.left);
                todo.Enqueue(n.right);
            }
            while (list.Count > 0 && list[^1] == null) list.RemoveAt(list.Count - 1);
            return list;
        }
        if (v == null) return null;
        if (ElementType(type) is { } element)
            return ((IEnumerable)v).Cast<object>().Select(x => Encode(x, element)).ToList();
        return v switch
        {
            char c => c.ToString(),
            string or bool => v,
            float or double or decimal => Convert.ToDouble(v),
            _ => Convert.ToInt64(v),
        };
    }

    // Compares two encoded values the way the case file asks for.
    internal static bool Matches(object got, object want, string compare)
    {
        if (compare == "exact") return Same(got, want);
        bool deep = compare == "unordered-deep";
        got = Normalize(got, deep);
        want = Normalize(want, deep);
        return Same(got, want) || (HasFloatRows(got) && MatchRows(got, want, deep));
    }

    static object Normalize(object v, bool deep) =>
        v is List<object> items
            ? items.Select(x => deep ? Normalize(x, deep) : x).Order(Comparer<object>.Create(Order)).ToList()
            : v;

    // Sorts numbers by value and lists element by element.
    static int Order(object a, object b)
    {
        if (a is List<object> x && b is List<object> y)
        {
            for (int i = 0; i < x.Count && i < y.Count; i++)
                if (Order(x[i], y[i]) is var c and not 0) return c;
            return x.Count.CompareTo(y.Count);
        }
        return a is string s && b is string t ? string.CompareOrdinal(s, t) : Comparer<object>.Default.Compare(a, b);
    }

    static bool HasFloatRows(object v) =>
        v is List<object> rows && rows.Any(row => row is List<object> cells && (HasFloatRows(row) || cells.Any(x => x is double)));

    // Pairs up rows of floats one by one. Sorting is not enough for them: values that differ only
    // within the tolerance can put equal rows in a different order.
    static bool MatchRows(object a, object b, bool deep)
    {
        if (a is not List<object> x || b is not List<object> y) return Same(a, b);
        if (x.Count != y.Count) return false;
        var left = new List<object>(y);
        foreach (var row in x)
        {
            int i = left.FindIndex(other => deep ? MatchRows(row, other, deep) : Same(row, other));
            if (i < 0) return false;
            left.RemoveAt(i);
        }
        return true;
    }

    static bool Same(object a, object b) => (a, b) switch
    {
        (List<object> x, List<object> y) => x.Count == y.Count && x.Zip(y).All(p => Same(p.First, p.Second)),
        (double x, double y) => x == y || Math.Abs(x - y) <= 1e-5,
        _ => Equals(a, b),
    };

    static string Pending(string id, IEnumerable<string> lines, object got) =>
        "no expected value yet. Paste this into LeetCode's custom testcase,\n" +
        $"then copy its Expected into cases/{id}.json:\n\n{string.Join("\n", lines)}\n\nyour output: {Show(got)}";

    static string Show(object v)
    {
        var s = v is JsonElement e ? e.GetRawText() : JsonSerializer.Serialize(v);
        return s.Length > 300 ? s[..300] + "..." : s;
    }
}

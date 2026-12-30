using System.Text;

namespace P0006;

// https://leetcode.com/problems/zigzag-conversion/

public class Solution
{
    public string Convert(string s, int numRows)
    {
        if (numRows == 1 || numRows >= s.Length)
        {
            return s;
        }

        StringBuilder result = new(s.Length);
        var period = 2 * (numRows - 1);
        foreach (var row in Enumerable.Range(0, numRows))
        {
            for (var i = 0; i - row < s.Length; i += period)
            {
                var left = i - row;
                var right = i + row;
                if (left >= 0)
                    result.Append(s[left]);
                if (row > 0 && row < numRows - 1 && right < s.Length)
                {
                    result.Append(s[right]);
                }
            }
        }

        return result.ToString();
    }
}

// ---- test ----

public class Tests
{
    public static TheoryData<string> Cases => Lc.Cases("0006");

    [Theory, MemberData(nameof(Cases))]
    public void Run(string name) => Lc.Run("0006", name, (string s, int numRows) => new Solution().Convert(s, numRows));
}

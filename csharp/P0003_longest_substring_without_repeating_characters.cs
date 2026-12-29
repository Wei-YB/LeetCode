namespace P0003;

// https://leetcode.com/problems/longest-substring-without-repeating-characters/

public class Solution {
    public int LengthOfLongestSubstring(string s) {
        int start = 0;
        int maxLen = -1;
        HashSet<char> set = new();
        for (int i = 0; i < s.Length; ++i)
        {
            if ( set.Contains(s[i]))
            {
                maxLen = Math.Max(maxLen, i - start);
                while (set.Contains(s[i]))
                {
                    set.Remove(s[start ++]);
                }
            }
            set.Add(s[i]);
        }

        maxLen = Math.Max(maxLen, s.Length - start);
        return maxLen;
    }
}

// ---- test ----

public class Tests
{
    public static TheoryData<string> Cases => Lc.Cases("0003");

    [Theory, MemberData(nameof(Cases))]
    public void Run(string name) => Lc.Run("0003", name, new Solution().LengthOfLongestSubstring);
}

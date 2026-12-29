namespace P0003;

// https://leetcode.com/problems/longest-substring-without-repeating-characters/

public class Solution {
    public int LengthOfLongestSubstring(string s) {
        throw new NotImplementedException();
    }
}

// ---- test ----

public class Tests
{
    public static TheoryData<string> Cases => Lc.Cases("0003");

    [Theory, MemberData(nameof(Cases))]
    public void Run(string name) => Lc.Run("0003", name, new Solution().LengthOfLongestSubstring);
}

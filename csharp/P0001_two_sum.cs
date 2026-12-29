namespace P0001;

// https://leetcode.com/problems/two-sum/

public class Solution {
    public int[] TwoSum(int[] nums, int target) {
        for(int i = 0; i < nums.Length; ++i)
        {
            for (int j = 0; j < i; ++j)
            {
                if(nums[i] + nums[j] == target)
                {
                    return new int[] {i, j};
                }
            }
        }
        return default;
    }
}

// ---- test ----

public class Tests
{
    public static TheoryData<string> Cases => Lc.Cases("0001");

    [Theory, MemberData(nameof(Cases))]
    public void Run(string name) => Lc.Run("0001", name, new Solution().TwoSum);
}

#include "lc.h"

// https://leetcode.com/problems/zigzag-conversion/

class Solution
{
public:
    string convert(string s, int numRows)
    {
        const int len = static_cast<int>(s.size());

        if (numRows == 1 || numRows >= len)
            return s;
        string result;
        result.reserve(s.size());
        for (int n = 0; n < numRows; ++n)
        {
            for (int i = 0; i - n < len; i = i + 2 * (numRows - 1))
            {
                int left = i - n;
                int right = i + n;
                if (left >= 0)
                {
                    result.push_back(s[left]);
                }
                if (n > 0 && n < numRows - 1 && right < len)
                {
                    result.push_back(s[right]);
                }
            }
        }

        return result;
    }
};

// ---- test ----

TEST_CASE("0006 zigzag_conversion")
{
    lc::run<string(string, int)>("0006", &Solution::convert);
}

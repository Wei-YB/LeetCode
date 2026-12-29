#include "lc.h"

// https://leetcode.com/problems/longest-substring-without-repeating-characters/

class Solution {
public:
    int lengthOfLongestSubstring(string s) {
        int start = 0;
        int maxLen = -1;
        unordered_set<char> rec;
        for(int i = 0; i < s.size(); ++i)
        {
            auto& ch = s[i];
            if(rec.contains(ch))
            {
                maxLen = max(maxLen, i - start);
                while(rec.contains(ch))
                    rec.erase(s[start++]);
            }
            
            rec.insert(ch);
        }
        maxLen = max(maxLen, (int)s.size() - start);
        return maxLen;
    }
};

// ---- test ----

TEST_CASE("0003 longest_substring_without_repeating_characters") {
    lc::run("0003", &Solution::lengthOfLongestSubstring);
}

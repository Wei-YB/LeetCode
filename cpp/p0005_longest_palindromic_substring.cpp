#include "lc.h"

// https://leetcode.com/problems/longest-palindromic-substring/

class Solution {
public:
    string longestPalindrome(string s) {
        int maxLength = 0, index =0 ;
        for(int i = 0; i < s.size(); ++i)
        {
            auto len = MaxLength1(s, i, i);
            if (len > maxLength)
            {
                maxLength = len;
                index = i - maxLength / 2;
            }
            len = MaxLength1(s, i, i + 1);
            if(len > maxLength)
            {
                maxLength = len;
                index = i - (maxLength / 2 - 1);
            }
        }

        return s.substr(index, maxLength);
    }

    int MaxLength1 (const string& s, int left, int right)
    {
        while(left >= 0 && right < s.size())
        {
            if(s[left] == s[right])
            {
                --left;
                ++right;
            }
            else{
                return right - left - 1;
            }
        }
        return right - left - 1;
    }
};

// ---- test ----

TEST_CASE("0005 longest_palindromic_substring") {
    lc::run<string(string)>("0005", &Solution::longestPalindrome);
}

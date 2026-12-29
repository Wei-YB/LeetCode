#include "lc.h"

// https://leetcode.com/problems/add-two-numbers/

/**
 * Definition for singly-linked list.
 * struct ListNode {
 *     int val;
 *     ListNode *next;
 *     ListNode() : val(0), next(nullptr) {}
 *     ListNode(int x) : val(x), next(nullptr) {}
 *     ListNode(int x, ListNode *next) : val(x), next(next) {}
 * };
 */
class Solution {
public:
    ListNode* addTwoNumbers(ListNode* l1, ListNode* l2) {
        return addWithCarry(l1, l2, 0);
    }

    ListNode* addWithCarry(ListNode* l1, ListNode* l2, int carryOn)
    {
        if (l1 == nullptr && l2 == nullptr && carryOn == 0)
        {
            return nullptr;
        }

        auto val = (l1 == nullptr ? 0 : l1->val) + (l2 == nullptr ? 0 : l2->val) + carryOn;
        return new ListNode ( val % 10, addWithCarry ( l1 == nullptr ? l1 : l1->next , l2 == nullptr ? l2 : l2->next, val / 10));
    }
};

// ---- test ----

TEST_CASE("0002 add_two_numbers") {
    lc::run("0002", &Solution::addTwoNumbers);
}

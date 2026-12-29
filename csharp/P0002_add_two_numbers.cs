namespace P0002;

// https://leetcode.com/problems/add-two-numbers/

/**
 * Definition for singly-linked list.
 * public class ListNode {
 *     public int val;
 *     public ListNode next;
 *     public ListNode(int val=0, ListNode next=null) {
 *         this.val = val;
 *         this.next = next;
 *     }
 * }
 */
public class Solution
{
    public ListNode AddTwoNumbers(ListNode l1, ListNode l2)
    {
        return AddTwoNumbersHelper(l1, l2, 0);
    }

    public ListNode AddTwoNumbersHelper(ListNode l1, ListNode l2, int carryOn)
    {
        if (l1 == null && l2 == null && carryOn == 0)
        {
            return null;
        }
        var value = (l1?.val ?? 0) + (l2?.val ?? 0) + carryOn;
        return new ListNode(value % 10, AddTwoNumbersHelper(l1?.next, l2?.next, value / 10));
    }
}

// ---- test ----

public class Tests
{
    public static TheoryData<string> Cases => Lc.Cases("0002");

    [Theory, MemberData(nameof(Cases))]
    public void Run(string name) => Lc.Run("0002", name, new Solution().AddTwoNumbers);
}

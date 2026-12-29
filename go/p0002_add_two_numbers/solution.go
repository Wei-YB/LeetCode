package p0002

// https://leetcode.com/problems/add-two-numbers/

/**
 * Definition for singly-linked list.
 * type ListNode struct {
 *     Val int
 *     Next *ListNode
 * }
 */
func addTwoNumbers(l1 *ListNode, l2 *ListNode) *ListNode {
	return addTwoNumbersHelper(l1, l2, 0)
}

func addTwoNumbersHelper(l1 *ListNode, l2 *ListNode, carryOn int) *ListNode {
	if l1 == nil && l2 == nil && carryOn == 0 {
		return nil
	} else if l1 == nil && l2 == nil {
		return &ListNode{Val: 1, Next: nil}
	} else if l1 != nil && l2 != nil {
		value := l1.Val + l2.Val + carryOn
		return &ListNode{Val: value % 10, Next: addTwoNumbersHelper(l1.Next, l2.Next, value/10)}
	} else if l1 == nil {
		value := l2.Val + carryOn
		return &ListNode{Val: value % 10, Next: addTwoNumbersHelper(l1, l2.Next, value/10)}
	} else {
		value := l1.Val + carryOn
		return &ListNode{Val: value % 10, Next: addTwoNumbersHelper(l1.Next, l2, value/10)}
	}
}

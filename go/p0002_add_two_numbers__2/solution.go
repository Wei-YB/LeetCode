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
	root := &ListNode{}
	tail := root
	carry := 0
	for !(l1 == nil && l2 == nil && carry == 0) {
		l1Val := 0
		if l1 != nil {
			l1Val = l1.Val
			l1 = l1.Next
		}
		l2Val := 0
		if l2 != nil {
			l2Val = l2.Val
			l2 = l2.Next
		}
		sum := l1Val + l2Val + carry
		carry = sum / 10
		tail.Next = &ListNode{Val: sum % 10, Next: nil}
		tail = tail.Next
	}
	return root.Next
}

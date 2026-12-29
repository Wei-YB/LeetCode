package p0001

// https://leetcode.com/problems/two-sum/

func twoSum(nums []int, target int) []int {
	index := map[int]int{}
	for i, v := range nums {
		if n, ok := index[target-v]; ok {
			return []int{n, i}
		}
		index[v] = i
	}
	return nil
}

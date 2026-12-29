package p0003

// https://leetcode.com/problems/longest-substring-without-repeating-characters/

func lengthOfLongestSubstring(s string) int {
	start := 0
	maxLen := -1
	record := map[byte]bool{}

	for i := range s {
		if record[s[i]] {
			maxLen = max(i-start, maxLen)
			for s[start] != s[i] {
				record[s[start]] = false
				start++
			}
			start++
		} else {
			record[s[i]] = true
		}
	}

	maxLen = max(len(s)-start, maxLen)
	return maxLen
}

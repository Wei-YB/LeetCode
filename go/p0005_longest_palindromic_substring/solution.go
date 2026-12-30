package p0005

// https://leetcode.com/problems/longest-palindromic-substring/

func longestPalindrome(s string) string {
	index := 0
	maxLen := 0
	for i := range s {
		len := calculateLength(s, i, i)
		if len > maxLen {
			index = i - len/2
			maxLen = len
		}

		len = calculateLength(s, i, i+1)
		if len > maxLen {
			index = i - (len/2 - 1)
			maxLen = len
		}
	}

	return s[index : index+maxLen]
}

func calculateLength(s string, left int, right int) int {
	for left >= 0 && right < len(s) {
		if s[right] == s[left] {
			left--
			right++
		} else {
			return right - left - 1
		}
	}

	return right - left - 1
}
